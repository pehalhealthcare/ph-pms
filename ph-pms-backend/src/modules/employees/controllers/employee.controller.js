import {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
} from '../services/employee.service.js';

export const getEmployeesController = async (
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
      designationId,
      teamId,
      reportingManagerId,
      employeeType,
      employmentMode,
      status,
      sortBy,
      sortOrder,
    } = req.query;

    const effectiveOrgId = organizationId || req.user?.organizationId;

    const result = await getEmployees({
      organizationId: effectiveOrgId,
      page,
      limit,
      search,
      departmentId,
      designationId,
      teamId,
      reportingManagerId,
      employeeType,
      employmentMode,
      status,
      sortBy,
      sortOrder,
    });

    return res.status(200).json({
      success: true,
      message:
        'Employees fetched successfully.',
      data: result.employees,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const getEmployeeController = async (
  req,
  res,
  next
) => {
  try {
    const {
      id: employeeId,
    } = req.params;

    const {
      organizationId,
    } = req.query;

    const employee =
      await getEmployeeById({
        organizationId,
        employeeId,
      });

    return res.status(200).json({
      success: true,
      message:
        'Employee fetched successfully.',
      data: employee,
    });
  } catch (error) {
    return next(error);
  }
};

export const createEmployeeController =
  async (req, res, next) => {
    try {
      const {
        organizationId,
        ...payload
      } = req.body;

      const employee =
        await createEmployee({
          organizationId,
          payload,
          userId: req.user.id,
        });

      return res.status(201).json({
        success: true,
        message:
          'Employee created successfully.',
        data: employee,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateEmployeeController =
  async (req, res, next) => {
    try {
      const {
        id: employeeId,
      } = req.params;

      const {
        organizationId,
        ...payload
      } = req.body;

      const employee =
        await updateEmployee({
          organizationId,
          employeeId,
          payload,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Employee updated successfully.',
        data: employee,
      });
    } catch (error) {
      return next(error);
    }
  };

export const updateEmployeeStatusController =
  async (req, res, next) => {
    try {
      const {
        id: employeeId,
      } = req.params;

      const {
        organizationId,
        status,
      } = req.body;

      const employee =
        await updateEmployeeStatus({
          organizationId,
          employeeId,
          status,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Employee status updated successfully.',
        data: employee,
      });
    } catch (error) {
      return next(error);
    }
  };

export const deleteEmployeeController =
  async (req, res, next) => {
    try {
      const {
        id: employeeId,
      } = req.params;

      const {
        organizationId,
      } = req.body;

      const result =
        await deleteEmployee({
          organizationId,
          employeeId,
          userId: req.user.id,
        });

      return res.status(200).json({
        success: true,
        message:
          'Employee deleted successfully.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  };