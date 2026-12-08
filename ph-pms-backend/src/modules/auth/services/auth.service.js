import crypto from 'crypto';

import { User } from '../../users/models/user.model.js';
import { Role } from '../../roles/models/role.model.js';
import { RefreshToken } from '../models/refresh-token.model.js';

import {
  comparePassword,
  hashPassword,
} from '../../../utils/password.js';

import {
  signAccess,
  signRefresh,
  verifyRefresh,
} from '../../../utils/jwt.js';

import {
  resolveRoleCode,
  getRoleProfile,
} from '../../../config/rbac-policy.js';

/*
|--------------------------------------------------------------------------
| AUTH CONFIG
|--------------------------------------------------------------------------
*/

const MAX_LOGIN_ATTEMPTS = Number(
  process.env.AUTH_MAX_LOGIN_ATTEMPTS || 5
);

const LOCK_DURATION_MINUTES = Number(
  process.env.AUTH_LOCK_DURATION_MINUTES || 15
);

/*
|--------------------------------------------------------------------------
| HELPERS
|--------------------------------------------------------------------------
*/

/**
 * Convert MongoDB ObjectId into string.
 */
const getOrganizationId = (user) => {
  return user?.organizationId
    ? user.organizationId.toString()
    : null;
};

/**
 * Convert employee ObjectId into string.
 */
const getEmployeeId = (user) => {
  return user?.employeeId
    ? user.employeeId.toString()
    : null;
};

/**
 * Hash refresh token before storing it in database.
 *
 * Never store raw refresh tokens.
 */
const hashToken = (token) => {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
};

/**
 * Every login session receives a token family.
 *
 * Refresh-token rotation happens inside the same family.
 */
const generateTokenFamily = () => {
  return crypto.randomUUID();
};

/*
|--------------------------------------------------------------------------
| SANITIZE USER
|--------------------------------------------------------------------------
*/

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  let obj;

  if (typeof user.toSafeObject === 'function') {
    obj = user.toSafeObject();
  } else if (typeof user.toObject === 'function') {
    obj = user.toObject();
  } else {
    obj = { ...user };
  }

  /*
  |--------------------------------------------------------------------------
  | Never expose sensitive authentication data
  |--------------------------------------------------------------------------
  */

  delete obj.password;
  delete obj.passwordHash;

  delete obj.mfaSecret;

  delete obj.passwordResetToken;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpiresAt;

  /*
  |--------------------------------------------------------------------------
  | Public IDs
  |--------------------------------------------------------------------------
  */

  obj.id =
    user._id?.toString?.() ||
    obj.id ||
    null;

  obj.organizationId =
    getOrganizationId(user);

  obj.employeeId =
    getEmployeeId(user);

  /*
  |--------------------------------------------------------------------------
  | Real Estate PMS RBAC Format
  |--------------------------------------------------------------------------
  | Format roles into populated objects conforming to client & real estate
  | enterprise requirements: { _id, id, name, code, scope, description, status }
  | Plus roleCodes array for code-based validation and role names.
  |--------------------------------------------------------------------------
  */
  if (Array.isArray(obj.roles)) {
    obj.roles = obj.roles.map((r) => {
      if (typeof r === 'object' && r !== null) {
        const id = r._id ? String(r._id) : String(r.id || '');
        return {
          _id: id,
          id,
          name: r.name || 'User',
          code: r.code || 'USER',
          scope: r.scope || 'ALL',
          description: r.description || null,
          status: r.status || 'ACTIVE',
        };
      }
      return r;
    });

    obj.roleCodes = obj.roles
      .map((r) => (typeof r === 'object' && r?.code ? r.code : String(r)))
      .filter(Boolean);

    if (obj.roles.length > 0) {
      const first = obj.roles[0];
      const primaryName = typeof first === 'object' && first?.name ? first.name : String(first);
      obj.primaryRole = primaryName;
      obj.role = primaryName;
    }
  } else {
    obj.roles = [];
    obj.roleCodes = [];
    obj.primaryRole = 'User';
    obj.role = 'User';
  }

  const canonicalCode = resolveRoleCode(obj);
  obj.primaryRoleCode = canonicalCode;
  obj.roleProfile = getRoleProfile(canonicalCode);

  return obj;
};

/*
|--------------------------------------------------------------------------
| BUILD AUTH RESPONSE
|--------------------------------------------------------------------------
*/

const buildAuthResponse = ({
  user,
  accessToken,
  refreshToken = null,
  refreshTokenId = null,
}) => {
  const organizationId =
    getOrganizationId(user);

  const employeeId =
    getEmployeeId(user);

  return {
    user: sanitizeUser(user),

    organizationId,

    employeeId,

    accessToken,

    ...(refreshToken
      ? {
          refreshToken,
        }
      : {}),

    ...(refreshTokenId
      ? {
          refreshTokenId,
        }
      : {}),
  };
};

/*
|--------------------------------------------------------------------------
| LOGIN
|--------------------------------------------------------------------------
*/

export const login = async ({
  email,
  password,
  rememberMe = false,
  ipAddress = null,
  userAgent = null,
  deviceId = null,
}) => {
  /*
  |--------------------------------------------------------------------------
  | Basic validation
  |--------------------------------------------------------------------------
  */

  if (!email || !password) {
    const error = new Error('Email and password are required');
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail =
    email.trim().toLowerCase();

  /*
  |--------------------------------------------------------------------------
  | Find user
  |--------------------------------------------------------------------------
  */

  const user = await User.findOne({
    email: normalizedEmail,
    deletedAt: null,
  }).select(
    '+password +passwordHash +mfaSecret'
  );

  /*
  |--------------------------------------------------------------------------
  | Generic authentication error
  |--------------------------------------------------------------------------
  | Do not reveal whether email exists.
  |--------------------------------------------------------------------------
  */

  if (!user) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Account status
  |--------------------------------------------------------------------------
  */

  if (user.status !== 'ACTIVE') {
    const error = new Error('Your account is not active');
    error.statusCode = 403;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Account lock
  |--------------------------------------------------------------------------
  */

  if (typeof user.isLocked === 'function') {
    if (user.isLocked()) {
      const error = new Error(
        'Too many failed login attempts. Please try again later.'
      );
      error.statusCode = 423;
      throw error;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Password
  |--------------------------------------------------------------------------
  */

  const passwordHash =
    user.password ||
    user.passwordHash;

  if (!passwordHash) {
    const error = new Error(
      'Authentication credentials are not configured correctly.'
    );
    error.statusCode = 500;
    throw error;
  }

  const passwordValid =
    await comparePassword(
      password,
      passwordHash
    );

  /*
  |--------------------------------------------------------------------------
  | Invalid password
  |--------------------------------------------------------------------------
  */

  if (!passwordValid) {
    if (
      typeof user.incrementLoginFailure ===
      'function'
    ) {
      user.incrementLoginFailure(
        MAX_LOGIN_ATTEMPTS,
        LOCK_DURATION_MINUTES
      );

      await user.save({
        validateBeforeSave: false,
      });
    }

    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Successful login
  |--------------------------------------------------------------------------
  */

  if (
    typeof user.clearLoginLock ===
    'function'
  ) {
    user.clearLoginLock();
  }

  user.lastLoginAt = new Date();
  user.lastLoginIp = ipAddress;

  await user.save({
    validateBeforeSave: false,
  });

  await user.populate({
    path: 'roles',
    select: '_id name code description scope status organizationId',
  });

  /*
  |--------------------------------------------------------------------------
  | Organization context
  |--------------------------------------------------------------------------
  |
  | IMPORTANT:
  |
  | organizationId can be null for a bootstrap/system admin.
  |
  | It must NOT block authentication.
  |
  | Resource-level authorization will decide whether the user can access
  | organization-scoped resources.
  |--------------------------------------------------------------------------
  */

  const organizationId =
    getOrganizationId(user);

  const employeeId =
    getEmployeeId(user);

  /*
  |--------------------------------------------------------------------------
  | Token family
  |--------------------------------------------------------------------------
  */

  const tokenFamily =
    generateTokenFamily();

  /*
  |--------------------------------------------------------------------------
  | ACCESS TOKEN
  |--------------------------------------------------------------------------
  */

  const accessPayload = {
    sub: user._id.toString(),

    organizationId,

    employeeId,

    type: 'access',
  };

  /*
  |--------------------------------------------------------------------------
  | REFRESH TOKEN
  |--------------------------------------------------------------------------
  */

  const refreshPayload = {
    sub: user._id.toString(),

    organizationId,

    type: 'refresh',

    tokenFamily,
  };

  const accessToken =
    signAccess(accessPayload);

  const refreshExpiresIn = rememberMe
    ? process.env.JWT_REMEMBER_REFRESH_EXPIRES || '30d'
    : process.env.JWT_REFRESH_EXPIRES || '7d';

  const refreshToken =
    signRefresh(refreshPayload, { expiresIn: refreshExpiresIn });

  /*
  |--------------------------------------------------------------------------
  | STORE REFRESH TOKEN HASH
  |--------------------------------------------------------------------------
  */

  const refreshTokenDocument =
    await RefreshToken.create({
      userId: user._id,

      tokenHash:
        hashToken(refreshToken),

      tokenFamily,

      expiresAt:
        getRefreshExpiryDate(refreshExpiresIn),

      ipAddress,

      userAgent,

      deviceId,
    });

  /*
  |--------------------------------------------------------------------------
  | LOGIN RESPONSE
  |--------------------------------------------------------------------------
  */

  return buildAuthResponse({
    user,

    accessToken,

    refreshToken,

    refreshTokenId:
      refreshTokenDocument._id.toString(),
  });
};

/*
|--------------------------------------------------------------------------
| REFRESH TOKEN
|--------------------------------------------------------------------------
*/

export const refresh = async ({
  refreshToken,
  ipAddress = null,
  userAgent = null,
  deviceId = null,
}) => {
  if (!refreshToken) {
    const error = new Error('Refresh token is required');
    error.statusCode = 400;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Verify JWT
  |--------------------------------------------------------------------------
  */

  let payload;

  try {
    payload =
      verifyRefresh(refreshToken);
  } catch {
    const error = new Error('Invalid or expired refresh token');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Validate payload
  |--------------------------------------------------------------------------
  */

  if (
    !payload?.sub ||
    payload.type !== 'refresh' ||
    !payload.tokenFamily
  ) {
    const error = new Error('Invalid refresh token');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Hash incoming token
  |--------------------------------------------------------------------------
  */

  const tokenHash =
    hashToken(refreshToken);

  /*
  |--------------------------------------------------------------------------
  | Find stored token
  |--------------------------------------------------------------------------
  */

  const storedToken =
    await RefreshToken.findOne({
      userId: payload.sub,

      tokenHash,

      tokenFamily:
        payload.tokenFamily,
    }).select('+tokenHash');

  if (!storedToken) {
    const error = new Error('Refresh token is invalid');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Refresh-token reuse detection
  |--------------------------------------------------------------------------
  */

  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      {
        userId: payload.sub,

        tokenFamily:
          payload.tokenFamily,

        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      }
    );

    const error = new Error('Refresh token has been revoked');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Expiry
  |--------------------------------------------------------------------------
  */

  if (
    storedToken.expiresAt.getTime() <=
    Date.now()
  ) {
    const error = new Error('Refresh token has expired');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | USER
  |--------------------------------------------------------------------------
  */

  const user = await User.findOne({
    _id: payload.sub,

    deletedAt: null,

    status: 'ACTIVE',
  }).populate({
    path: 'roles',
    select: '_id name code description scope status organizationId',
  });

  if (!user) {
    const error = new Error('User account is no longer active');
    error.statusCode = 401;
    throw error;
  }

  /*
  |--------------------------------------------------------------------------
  | Organization
  |--------------------------------------------------------------------------
  |
  | Do NOT block refresh when organizationId is null.
  |
  | Bootstrap admin may authenticate before creating the organization.
  |--------------------------------------------------------------------------
  */

  const organizationId =
    getOrganizationId(user);

  const employeeId =
    getEmployeeId(user);

  /*
  |--------------------------------------------------------------------------
  | ROTATE REFRESH TOKEN
  |--------------------------------------------------------------------------
  */

  const newRefreshToken =
    signRefresh({
      sub: user._id.toString(),

      organizationId,

      type: 'refresh',

      tokenFamily:
        payload.tokenFamily,
    });

  const newRefreshTokenDocument =
    await RefreshToken.create({
      userId: user._id,

      tokenHash:
        hashToken(newRefreshToken),

      tokenFamily:
        payload.tokenFamily,

      expiresAt:
        getRefreshExpiryDate(),

      ipAddress,

      userAgent,

      deviceId,
    });

  /*
  |--------------------------------------------------------------------------
  | Revoke previous token
  |--------------------------------------------------------------------------
  */

  storedToken.revokedAt =
    new Date();

  storedToken.replacedByTokenId =
    newRefreshTokenDocument._id;

  await storedToken.save();

  /*
  |--------------------------------------------------------------------------
  | NEW ACCESS TOKEN
  |--------------------------------------------------------------------------
  */

  const accessToken =
    signAccess({
      sub: user._id.toString(),

      organizationId,

      employeeId,

      type: 'access',
    });

  /*
  |--------------------------------------------------------------------------
  | RESPONSE
  |--------------------------------------------------------------------------
  */

  return buildAuthResponse({
    user,

    accessToken,

    refreshToken:
      newRefreshToken,

    refreshTokenId:
      newRefreshTokenDocument._id.toString(),
  });
};

/*
|--------------------------------------------------------------------------
| LOGOUT
|--------------------------------------------------------------------------
*/

export const logout = async ({
  refreshToken,
}) => {
  if (!refreshToken) {
    return;
  }

  const tokenHash =
    hashToken(refreshToken);

  await RefreshToken.updateOne(
    {
      tokenHash,

      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );
};

/*
|--------------------------------------------------------------------------
| LOGOUT ALL DEVICES
|--------------------------------------------------------------------------
*/

export const logoutAll = async ({
  userId,
}) => {
  await RefreshToken.updateMany(
    {
      userId,

      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  await User.updateOne(
    {
      _id: userId,
    },
    {
      $inc: {
        refreshTokenVersion: 1,
      },
    }
  );
};

/*
|--------------------------------------------------------------------------
| CURRENT USER
|--------------------------------------------------------------------------
*/

export const getCurrentUser = async (
  userId
) => {
  const user =
    await User.findOne({
      _id: userId,

      deletedAt: null,
    }).populate({
      path: 'roles',
      select: '_id name code description scope status organizationId',
    });

  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  // Fallback in case roles was unpopulated or missed
  if (
    Array.isArray(user.roles) &&
    user.roles.length > 0 &&
    (typeof user.roles[0] !== 'object' || !user.roles[0]?.name)
  ) {
    const roleIds = user.roles.map((r) => (typeof r === 'object' && r?._id ? r._id : r));
    const populated = await Role.find({ _id: { $in: roleIds } })
      .select('_id name code description scope status organizationId')
      .lean();
    if (populated && populated.length > 0) {
      user.roles = populated;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | IMPORTANT
  |--------------------------------------------------------------------------
  |
  | Do NOT reject user because organizationId is null.
  |
  | The frontend can use this state to show Organization Setup.
  |--------------------------------------------------------------------------
  */

  return {
    user:
      sanitizeUser(user),

    organizationId:
      getOrganizationId(user),

    employeeId:
      getEmployeeId(user),
  };
};

/*
|--------------------------------------------------------------------------
| PASSWORD RESET & CHANGE
|--------------------------------------------------------------------------
*/

const RESET_TOKEN_TTL_MINUTES = Number(
  process.env.AUTH_RESET_TOKEN_TTL_MINUTES || 30
);

const PASSWORD_HISTORY_LIMIT = 5;

const maskEmail = (email = '') => {
  const [local = '', domain = ''] = String(email).split('@');
  if (!local || !domain) return email;
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
};

export const forgotPassword = async ({ email }) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    const error = new Error('Work email is required');
    error.statusCode = 400;
    throw error;
  }

  const user = await User.findOne({
    email: normalizedEmail,
    deletedAt: null,
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    const error = new Error(
      'No account found with this work email address. Please check the email and try again.'
    );
    error.statusCode = 404;
    throw error;
  }

  if (user.status !== 'ACTIVE') {
    const error = new Error(
      'Your account is currently not active. Please contact your administrator.'
    );
    error.statusCode = 403;
    throw error;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = expiresAt;
  await user.save({ validateBeforeSave: false });

  const clientBase = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');
  const resetUrl = `${clientBase}/auth/reset-password?token=${rawToken}`;

  return {
    sent: true,
    email: user.email,
    userName: user.name || 'User',
    expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
    expiresAt: expiresAt.toISOString(),
    ...(process.env.NODE_ENV !== 'production'
      ? {
          resetUrl,
          resetToken: rawToken,
        }
      : {}),
  };
};

export const verifyResetToken = async ({ token }) => {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    const error = new Error('Reset link is invalid or has expired.');
    error.statusCode = 400;
    throw error;
  }

  const tokenHash = hashToken(cleanToken);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    deletedAt: null,
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (
    !user ||
    !user.passwordResetExpiresAt ||
    user.passwordResetExpiresAt.getTime() <= Date.now()
  ) {
    const error = new Error('This reset link is invalid or has expired.');
    error.statusCode = 400;
    throw error;
  }

  return {
    valid: true,
    email: maskEmail(user.email),
    expiresAt: user.passwordResetExpiresAt.toISOString(),
  };
};

export const resetPassword = async ({ token, newPassword }) => {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    const error = new Error('Reset link is invalid or has expired.');
    error.statusCode = 400;
    throw error;
  }

  const tokenHash = hashToken(cleanToken);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    deletedAt: null,
  }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt +passwordHistory');

  if (
    !user ||
    !user.passwordResetExpiresAt ||
    user.passwordResetExpiresAt.getTime() <= Date.now()
  ) {
    const error = new Error('This reset link is invalid or has expired.');
    error.statusCode = 400;
    throw error;
  }

  const previousHashes = [
    ...(user.passwordHash ? [user.passwordHash] : []),
    ...(Array.isArray(user.passwordHistory) ? user.passwordHistory : []),
  ].slice(0, PASSWORD_HISTORY_LIMIT);

  for (const prevHash of previousHashes) {
    if (prevHash && (await comparePassword(newPassword, prevHash))) {
      const error = new Error(
        'New password cannot match any of your last 5 passwords. Please choose a different password.'
      );
      error.statusCode = 400;
      throw error;
    }
  }

  const newHash = await hashPassword(newPassword);

  user.passwordHistory = previousHashes.slice(0, PASSWORD_HISTORY_LIMIT);
  user.passwordHash = newHash;
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.refreshTokenVersion = (user.refreshTokenVersion || 0) + 1;

  await user.save({ validateBeforeSave: false });

  await RefreshToken.updateMany(
    {
      userId: user._id,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  return {
    reset: true,
    email: maskEmail(user.email),
  };
};

export const changePassword = async ({
  userId,
  currentPassword,
  newPassword,
}) => {
  const user = await User.findOne({
    _id: userId,
    deletedAt: null,
  }).select('+passwordHash +passwordHistory');

  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const currentValid = await comparePassword(
    currentPassword,
    user.passwordHash
  );

  if (!currentValid) {
    const error = new Error('Current password is incorrect.');
    error.statusCode = 400;
    throw error;
  }

  const previousHashes = [
    ...(user.passwordHash ? [user.passwordHash] : []),
    ...(Array.isArray(user.passwordHistory) ? user.passwordHistory : []),
  ].slice(0, PASSWORD_HISTORY_LIMIT);

  for (const prevHash of previousHashes) {
    if (prevHash && (await comparePassword(newPassword, prevHash))) {
      const error = new Error(
        'New password cannot match any of your last 5 passwords.'
      );
      error.statusCode = 400;
      throw error;
    }
  }

  user.passwordHistory = previousHashes.slice(0, PASSWORD_HISTORY_LIMIT);
  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.refreshTokenVersion = (user.refreshTokenVersion || 0) + 1;

  await user.save({ validateBeforeSave: false });

  await RefreshToken.updateMany(
    {
      userId: user._id,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  return { updated: true };
};

/*
|--------------------------------------------------------------------------
| REFRESH TOKEN EXPIRY
|--------------------------------------------------------------------------
*/

const getRefreshExpiryDate = (customExpiresIn = null) => {
  const expiresIn =
    customExpiresIn ||
    process.env.JWT_REFRESH_EXPIRES ||
    '7d';

  const match =
    expiresIn.match(
      /^(\d+)([smhd])$/
    );

  /*
  |--------------------------------------------------------------------------
  | Invalid config fallback
  |--------------------------------------------------------------------------
  */

  if (!match) {
    return new Date(
      Date.now() +
        7 *
          24 *
          60 *
          60 *
          1000
    );
  }

  const value =
    Number(match[1]);

  const unit =
    match[2];

  const multipliers = {
    s: 1000,

    m:
      60 *
      1000,

    h:
      60 *
      60 *
      1000,

    d:
      24 *
      60 *
      60 *
      1000,
  };

  return new Date(
    Date.now() +
      value *
        multipliers[unit]
  );
};