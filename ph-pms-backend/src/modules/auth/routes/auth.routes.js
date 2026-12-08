import { Router } from 'express';

import {
  login,
  refresh,
  logout,
  logoutAll,
  me,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  changePassword,
} from '../controllers/auth.controller.js';

import {
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  verifyResetTokenSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '../validators/auth.validator.js';

import {
  authenticate,
} from '../../../middleware/auth.middleware.js';

import {
  validate,
} from '../../../middleware/validation.middleware.js';

import {
  authRateLimit,
} from '../../../middleware/rate-limit.middleware.js';

const router = Router();

/*
|--------------------------------------------------------------------------
| Public
|--------------------------------------------------------------------------
*/

router.post(
  '/login',
  validate(loginSchema),
  login
);

router.post(
  '/refresh',
  validate(refreshSchema),
  refresh
);

router.post(
  '/logout',
  logout
);

router.post(
  '/forgot-password',
  authRateLimit,
  validate(forgotPasswordSchema),
  forgotPassword
);

router.get(
  '/reset-password/verify',
  validate(verifyResetTokenSchema, 'query'),
  verifyResetToken
);

router.post(
  '/reset-password',
  authRateLimit,
  validate(resetPasswordSchema),
  resetPassword
);

/*
|--------------------------------------------------------------------------
| Protected
|--------------------------------------------------------------------------
*/

router.get(
  '/me',
  authenticate,
  me
);

router.post(
  '/logout-all',
  authenticate,
  logoutAll
);

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  changePassword
);

export default router;