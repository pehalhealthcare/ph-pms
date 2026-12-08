import { verifyAccess } from "../utils/jwt.js";

import { User } from "../modules/users/models/user.model.js";

import { Role } from "../modules/roles/models/role.model.js";

/**
 * Create authentication error.
 */
function authError(message, statusCode, code) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

/**
 * Extract Bearer token.
 *
 * Expected:
 *
 * Authorization: Bearer <JWT>
 */
function extractBearerToken(authorization) {
  if (typeof authorization !== "string") {
    return null;
  }

  const parts = authorization.trim().split(/\s+/);

  if (parts.length !== 2) {
    return null;
  }

  const [scheme, token] = parts;

  if (scheme.toLowerCase() !== "bearer") {
    return null;
  }

  if (!token) {
    return null;
  }

  return token;
}

/**
 * Load active roles assigned to the user.
 *
 * Important:
 * - User.roles contains Role ObjectIds.
 * - Roles are loaded separately so organization
 *   isolation can be enforced.
 * - Existing Role.permissions format is preserved.
 */
async function loadUserRoles(user) {
  if (
    !Array.isArray(user?.roles) ||
    user.roles.length === 0
  ) {
    return [];
  }

  const organizationConditions = [
    {
      organizationId:
        user.organizationId || null,
    },
  ];

  /*
   * Organization users may also receive
   * global/system roles.
   */
  if (user.organizationId) {
    organizationConditions.push({
      organizationId: null,
    });
  }

  const roles =
    await Role.find({
      _id: {
        $in: user.roles,
      },

      $or:
        organizationConditions,

      $and: [
        {
          $or: [
            {
              status: "ACTIVE",
            },
            {
              status: {
                $exists: false,
              },
            },
          ],
        },
      ],
    })
      .select(
        "_id name code description permissions scope status organizationId"
      )
      .populate({
        path: "permissions",
        select:
          "_id name code module resource action scope description",
      })
      .lean();

  return roles;
}

/**
 * Authentication middleware.
 *
 * Responsibilities:
 *
 * 1. Read Bearer access token
 * 2. Verify JWT
 * 3. Resolve current user from MongoDB
 * 4. Check account status
 * 5. Check session/token version
 * 6. Check password version
 * 7. Load user's roles
 * 8. Attach normalized req.user
 *
 * IMPORTANT:
 *
 * This middleware DOES NOT require organizationId.
 *
 * Organization requirement belongs to:
 *
 * requireOrganization()
 */
export async function auth(req, res, next) {
  try {
    /*
     * ========================================================
     * 1. READ AUTHORIZATION HEADER
     * ========================================================
     */

    const authorization = req.headers.authorization;

    if (!authorization) {
      return next(
        authError(
          "Authentication required.",
          401,
          "AUTHENTICATION_REQUIRED"
        )
      );
    }

    /*
     * ========================================================
     * 2. EXTRACT BEARER TOKEN
     * ========================================================
     */

    const token = extractBearerToken(authorization);

    if (!token) {
      return next(
        authError(
          "Invalid authorization header.",
          401,
          "INVALID_AUTHORIZATION_HEADER"
        )
      );
    }

    /*
     * ========================================================
     * 3. VERIFY JWT
     * ========================================================
     */

    let payload;

    try {
      payload = verifyAccess(token);
    } catch {
      return next(
        authError(
          "Invalid or expired access token.",
          401,
          "INVALID_ACCESS_TOKEN"
        )
      );
    }

    if (!payload || typeof payload !== "object") {
      return next(
        authError(
          "Invalid access token.",
          401,
          "INVALID_ACCESS_TOKEN"
        )
      );
    }

    /*
     * ========================================================
     * 4. RESOLVE USER ID
     * ========================================================
     */

    const userId =
      payload.sub ||
      payload.id ||
      payload.userId;

    if (!userId) {
      return next(
        authError(
          "Invalid access token.",
          401,
          "TOKEN_SUBJECT_MISSING"
        )
      );
    }

    /*
     * ========================================================
     * 5. LOAD CURRENT USER
     * ========================================================
     *
     * MongoDB is the source of truth.
     *
     * We intentionally do NOT trust:
     *
     * organizationId
     * email
     * status
     * roles
     *
     * from JWT for authorization decisions.
     */

    const user = await User.findById(userId)
      .select(
        "_id name email phone status organizationId roles permissions employeeId refreshTokenVersion passwordChangedAt"
      )
      .lean();

    /*
     * ========================================================
     * 6. USER NOT FOUND
     * ========================================================
     */

    if (!user) {
      return next(
        authError(
          "User account not found.",
          401,
          "USER_NOT_FOUND"
        )
      );
    }

    /*
     * ========================================================
     * 7. ACCOUNT STATUS
     * ========================================================
     */

    switch (user.status) {
      case "ACTIVE":
        break;

      case "SUSPENDED":
        return next(
          authError(
            "Your account has been suspended.",
            403,
            "ACCOUNT_SUSPENDED"
          )
        );

      case "LOCKED":
        return next(
          authError(
            "Your account is locked.",
            403,
            "ACCOUNT_LOCKED"
          )
        );

      case "INACTIVE":
      default:
        return next(
          authError(
            "Your account is inactive.",
            403,
            "ACCOUNT_INACTIVE"
          )
        );
    }

    /*
     * ========================================================
     * 8. TOKEN VERSION CHECK
     * ========================================================
     *
     * Allows logout-all/session revocation.
     */

    if (
      payload.tokenVersion !== undefined &&
      Number(payload.tokenVersion) !==
        Number(user.refreshTokenVersion || 0)
    ) {
      return next(
        authError(
          "Your session is no longer valid. Please sign in again.",
          401,
          "SESSION_REVOKED"
        )
      );
    }

    /*
     * ========================================================
     * 9. PASSWORD VERSION CHECK
     * ========================================================
     *
     * If passwordChangedAt exists and token was
     * issued before password change, invalidate token.
     */

    if (user.passwordChangedAt && payload.iat) {
      const issuedAt = Number(payload.iat) * 1000;

      const passwordChangedAt = new Date(
        user.passwordChangedAt
      ).getTime();

      if (
        Number.isFinite(issuedAt) &&
        Number.isFinite(passwordChangedAt) &&
        issuedAt < passwordChangedAt
      ) {
        return next(
          authError(
            "Your session is no longer valid. Please sign in again.",
            401,
            "PASSWORD_CHANGED"
          )
        );
      }
    }

    /*
     * ========================================================
     * 10. LOAD USER ROLES
     * ========================================================
     */

    const roles = await loadUserRoles(user);

    /*
     * ========================================================
     * 11. NORMALIZED REQUEST USER
     * ========================================================
     *
     * Keep both:
     *
     * req.user.id
     * req.user._id
     *
     * because existing PH-PMS modules may use both.
     */

    req.user = {
      id: user._id,

      _id: user._id,

      organizationId:
        user.organizationId || null,

      employeeId:
        user.employeeId || null,

      name: user.name,

      email: user.email,

      phone: user.phone || null,

      status: user.status,

      roles,

      permissions: Array.isArray(user.permissions)
        ? user.permissions
        : [],
    };

    /*
     * ========================================================
     * 12. AUTH CONTEXT
     * ========================================================
     */

    req.auth = {
      userId: user._id,

      tokenId:
        payload.jti ||
        payload.tokenId ||
        null,

      issuedAt:
        payload.iat ||
        null,

      expiresAt:
        payload.exp ||
        null,

      tokenVersion:
        payload.tokenVersion ?? null,
    };

    /*
     * ========================================================
     * 13. CONTINUE REQUEST
     * ========================================================
     */

    return next();
  } catch (error) {
    return next(error);
  }
}

export default auth;

export { auth as authenticate };