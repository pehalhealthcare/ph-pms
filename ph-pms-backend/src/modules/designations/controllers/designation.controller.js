import {
  getDesignations,
  getDesignationById,
  createDesignation,
  updateDesignation,
  updateDesignationStatus,
  deleteDesignation,
} from '../services/designation.service.js';

export const getDesignationsController = async (
  req,
  res,
  next
) => {
  try {
    const {
      organizationId,
      page,
      limit,
      search,
      departmentId,
      status,
      level,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getDesignations({
      organizationId,
      page,
      limit,
      search,
      departmentId,
      status,
      level,
      sortBy,
      sortOrder,
    });

    return res.status(200).json({
      success: true,
      message:
        'Designations fetched successfully.',
      data: result.designations,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const getDesignationController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: designationId,
    } = req.params;

    const {
      organizationId,
    } = req.query;

    const designation =
      await getDesignationById({
        organizationId,
        designationId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Designation fetched successfully.',
      data: designation,
    });
  } catch (error) {
    return next(error);
  }
};

export const createDesignationController =
  async (req, res, next) => {
    try {
      const {
        organizationId,
        ...payload
      } = req.body;

      const designation =
        await createDesignation({
          organizationId,
          payload,
          userId: req.user.id,
        });

      return res.status(201).json({
        success: true,
        message:
          'Designation created successfully.',
        data: designation,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateDesignationController =
  async (req, res, next) => {
    try {
      const {
        id: designationId,
      } = req.params;

      const {
        organizationId,
        ...payload
      } = req.body;

      const designation =
        await updateDesignation({
          organizationId,
          designationId,
          payload,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Designation updated successfully.',
        data: designation,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateDesignationStatusController =
  async (req, res, next) => {
    try {
      const {
        id: designationId,
      } = req.params;

      const {
        organizationId,
        status,
      } = req.body;

      const designation =
        await updateDesignationStatus({
          organizationId,
          designationId,
          status,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Designation status updated successfully.',
        data: designation,
      });
    } catch (error) {
      return next(error);
    }
  };

export const deleteDesignationController =
  async (req, res, next) => {
    try {
      const {
        id: designationId,
      } = req.params;

      const {
        organizationId,
      } = req.body;

      const result =
        await deleteDesignation({
          organizationId,
          designationId,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Designation deleted successfully.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  };