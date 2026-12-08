import {
  getDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  updateDepartmentStatus,
  deleteDepartment,
} from '../services/department.service.js';

/**
 * GET /api/v1/departments
 */
export const getDepartmentsController = async (req, res, next) => {
  try {
    const {
      organizationId,
      page,
      limit,
      search,
      status,
      type,
      parentDepartmentId,
      sortBy,
      sortOrder,
    } = req.query;

    const result = await getDepartments({
      organizationId,
      page,
      limit,
      search,
      status,
      type,
      parentDepartmentId,
      sortBy,
      sortOrder,
    });

    return res.status(200).json({
      success: true,
      message: 'Departments fetched successfully.',
      data: result.departments,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/departments/:id
 */
export const getDepartmentController = async (req, res, next) => {
  try {
    const { id: departmentId } = req.params;
    const { organizationId } = req.query;

    const department = await getDepartmentById({
      organizationId,
      departmentId,
    });

    return res.status(200).json({
      success: true,
      message: 'Department fetched successfully.',
      data: department,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/departments
 */
export const createDepartmentController = async (req, res, next) => {
  try {
    const {
      organizationId,
      ...payload
    } = req.body;

    const department = await createDepartment({
      organizationId,
      payload,
      userId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data: department,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/departments/:id
 */
export const updateDepartmentController = async (req, res, next) => {
  try {
    const { id: departmentId } = req.params;
    const { organizationId } = req.body;

    const department = await updateDepartment({
      organizationId,
      departmentId,
      payload: req.body,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully.',
      data: department,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/departments/:id/status
 */
export const updateDepartmentStatusController = async (
  req,
  res,
  next
) => {
  try {
    const { id: departmentId } = req.params;
    const { organizationId, status } = req.body;

    const department = await updateDepartmentStatus({
      organizationId,
      departmentId,
      status,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Department status updated successfully.',
      data: department,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/v1/departments/:id
 */
export const deleteDepartmentController = async (req, res, next) => {
  try {
    const { id: departmentId } = req.params;
    const { organizationId } = req.body;

    const department = await deleteDepartment({
      organizationId,
      departmentId,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Department deleted successfully.',
      data: department,
    });
  } catch (error) {
    return next(error);
  }
};