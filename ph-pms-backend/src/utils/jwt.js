import jwt from 'jsonwebtoken';

const ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET;

const REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET;

const ACCESS_EXPIRES_IN =
  process.env.JWT_ACCESS_EXPIRES ||
  '15m';

const REFRESH_EXPIRES_IN =
  process.env.JWT_REFRESH_EXPIRES ||
  '7d';

if (!ACCESS_SECRET) {
  throw new Error(
    'JWT_ACCESS_SECRET is not configured'
  );
}

if (!REFRESH_SECRET) {
  throw new Error(
    'JWT_REFRESH_SECRET is not configured'
  );
}

export const signAccess = (payload) => {
  return jwt.sign(
    payload,
    ACCESS_SECRET,
    {
      expiresIn: ACCESS_EXPIRES_IN,
    }
  );
};

export const signRefresh = (payload, options = {}) => {
  return jwt.sign(
    payload,
    REFRESH_SECRET,
    {
      expiresIn: options.expiresIn || REFRESH_EXPIRES_IN,
    }
  );
};

export const verifyAccess = (token) => {
  return jwt.verify(
    token,
    ACCESS_SECRET
  );
};

export const verifyRefresh = (token) => {
  return jwt.verify(
    token,
    REFRESH_SECRET
  );
};