import * as authService from '../services/auth.service.js';

/*
|--------------------------------------------------------------------------
| REQUEST META
|--------------------------------------------------------------------------
*/

const getRequestMeta = (req) => ({
  ipAddress:
    req.ip ||
    req.headers['x-forwarded-for'] ||
    null,

  userAgent:
    req.headers['user-agent'] ||
    null,

  deviceId:
    req.body?.deviceId ||
    req.headers['x-device-id'] ||
    null,
});

/*
|--------------------------------------------------------------------------
| LOGIN
|--------------------------------------------------------------------------
*/

export const login = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.login({
        ...req.body,

        ...getRequestMeta(req),
      });

    return res.status(200).json({
      success: true,

      message:
        'Login successful',

      data: {
        user: result.user,

        organizationId:
          result.organizationId,

        employeeId:
          result.employeeId,

        accessToken:
          result.accessToken,

        refreshToken:
          result.refreshToken,

        refreshTokenId:
          result.refreshTokenId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| REFRESH TOKEN
|--------------------------------------------------------------------------
*/

export const refresh = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.refresh({
        ...req.body,

        ...getRequestMeta(req),
      });

    return res.status(200).json({
      success: true,

      message:
        'Token refreshed successfully',

      data: {
        user: result.user,

        organizationId:
          result.organizationId,

        employeeId:
          result.employeeId,

        accessToken:
          result.accessToken,

        refreshToken:
          result.refreshToken,

        refreshTokenId:
          result.refreshTokenId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| LOGOUT
|--------------------------------------------------------------------------
*/

export const logout = async (
  req,
  res,
  next
) => {
  try {
    await authService.logout({
      refreshToken:
        req.body?.refreshToken,
    });

    return res.status(200).json({
      success: true,

      message:
        'Logout successful',
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| LOGOUT ALL DEVICES
|--------------------------------------------------------------------------
*/

export const logoutAll = async (
  req,
  res,
  next
) => {
  try {
    await authService.logoutAll({
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,

      message:
        'Logged out from all devices',
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| CURRENT USER
|--------------------------------------------------------------------------
*/

export const me = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.getCurrentUser(
        req.user.id
      );

    return res.status(200).json({
      success: true,

      data: {
        user: result.user,

        organizationId:
          result.organizationId,

        employeeId:
          result.employeeId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| FORGOT PASSWORD
|--------------------------------------------------------------------------
*/

export const forgotPassword = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.forgotPassword({
        email: req.body.email,
      });

    return res.status(200).json({
      success: true,
      message: 'Password reset link has been sent to your work email.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| VERIFY RESET TOKEN
|--------------------------------------------------------------------------
*/

export const verifyResetToken = async (
  req,
  res,
  next
) => {
  try {
    const token =
      req.validated?.query?.token ||
      req.query?.token;

    const result =
      await authService.verifyResetToken({
        token,
      });

    return res.status(200).json({
      success: true,
      message: 'Reset token is valid.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| RESET PASSWORD
|--------------------------------------------------------------------------
*/

export const resetPassword = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.resetPassword({
        token: req.body.token,
        newPassword: req.body.newPassword,
      });

    return res.status(200).json({
      success: true,
      message: 'Your password has been updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/*
|--------------------------------------------------------------------------
| CHANGE PASSWORD (AUTHENTICATED / EXPIRED)
|--------------------------------------------------------------------------
*/

export const changePassword = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await authService.changePassword({
        userId: req.user.id,
        currentPassword: req.body.currentPassword,
        newPassword: req.body.newPassword,
      });

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};