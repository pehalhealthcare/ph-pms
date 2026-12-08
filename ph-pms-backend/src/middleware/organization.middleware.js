export const requireOrganization = (req, res, next) => {
  if (!req.user?.organizationId) {
    return res.status(403).json({
      success: false,
      message:
        'Organization setup is required before accessing this resource.',
      code: 'ORGANIZATION_SETUP_REQUIRED',
    });
  }

  next();
};