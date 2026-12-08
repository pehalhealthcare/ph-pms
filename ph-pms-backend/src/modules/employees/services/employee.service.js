import mongoose from 'mongoose';

import { Employee } from '../models/employee.model.js';
import { Organization } from '../../organizations/models/organization.model.js';
import { Department } from '../../departments/models/department.model.js';
import { Designation } from '../../designations/models/designation.model.js';
import { Team } from '../../teams/models/team.model.js';
import { User } from '../../users/models/user.model.js';

const { Types } = mongoose;

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const assertValidObjectId = (
  value,
  fieldName = 'ID'
) => {
  if (!value || !Types.ObjectId.isValid(value)) {
    const error = new Error(
      `Invalid ${fieldName}.`
    );

    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_ID';

    throw error;
  }
};

const throwBadRequest = (message, code = 'BAD_REQUEST') => {
  const error = new Error(message);

  error.statusCode = 400;
  error.code = code;

  throw error;
};

const throwNotFound = (message) => {
  const error = new Error(message);

  error.statusCode = 404;
  error.code = 'NOT_FOUND';

  throw error;
};

const throwConflict = (message) => {
  const error = new Error(message);

  error.statusCode = 409;
  error.code = 'CONFLICT';

  throw error;
};

/* -------------------------------------------------------------------------- */
/* Organization                                                               */
/* -------------------------------------------------------------------------- */

const ensureOrganizationExists = async (
  organizationId
) => {
  assertValidObjectId(
    organizationId,
    'organization ID'
  );

  const organization =
    await Organization.findOne({
      _id: organizationId,
      deletedAt: null,
    }).lean();

  if (!organization) {
    throwNotFound(
      'Organization not found or has been deleted.'
    );
  }

  return organization;
};

/* -------------------------------------------------------------------------- */
/* Department                                                                 */
/* -------------------------------------------------------------------------- */

const ensureDepartmentExists = async ({
  organizationId,
  departmentId,
}) => {
  if (!departmentId) {
    return null;
  }

  assertValidObjectId(
    departmentId,
    'department ID'
  );

  const department =
    await Department.findOne({
      _id: departmentId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!department) {
    throwNotFound(
      'Department not found in this organization.'
    );
  }

  if (department.status !== 'ACTIVE') {
    throwBadRequest(
      'Employee cannot be assigned to an inactive department.',
      'DEPARTMENT_INACTIVE'
    );
  }

  return department;
};

/* -------------------------------------------------------------------------- */
/* Designation                                                                */
/* -------------------------------------------------------------------------- */

const ensureDesignationExists = async ({
  organizationId,
  designationId,
}) => {
  if (!designationId) {
    return null;
  }

  assertValidObjectId(
    designationId,
    'designation ID'
  );

  const designation =
    await Designation.findOne({
      _id: designationId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!designation) {
    throwNotFound(
      'Designation not found in this organization.'
    );
  }

  if (designation.status !== 'ACTIVE') {
    throwBadRequest(
      'Employee cannot be assigned to an inactive designation.',
      'DESIGNATION_INACTIVE'
    );
  }

  return designation;
};

/* -------------------------------------------------------------------------- */
/* Team                                                                       */
/* -------------------------------------------------------------------------- */

const ensureTeamExists = async ({
  organizationId,
  teamId,
}) => {
  if (!teamId) {
    return null;
  }

  assertValidObjectId(
    teamId,
    'team ID'
  );

  const team =
    await Team.findOne({
      _id: teamId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!team) {
    throwNotFound(
      'Team not found in this organization.'
    );
  }

  if (team.status !== 'ACTIVE') {
    throwBadRequest(
      'Employee cannot be assigned to an inactive team.',
      'TEAM_INACTIVE'
    );
  }

  return team;
};

/* -------------------------------------------------------------------------- */
/* User                                                                       */
/* -------------------------------------------------------------------------- */

const ensureUserExists = async ({
  organizationId,
  userId,
}) => {
  if (!userId) {
    return null;
  }

  assertValidObjectId(
    userId,
    'user ID'
  );

  const user =
    await User.findOne({
      _id: userId,
      deletedAt: null,
    }).lean();

  if (!user) {
    throwNotFound(
      'User account not found.'
    );
  }

  if (user.status !== 'ACTIVE') {
    throwBadRequest(
      'Employee cannot be linked to an inactive user account.',
      'USER_INACTIVE'
    );
  }

  /**
   * If the user already belongs to another organization,
   * do not allow cross-organization linking.
   */
  if (
    user.organizationId &&
    user.organizationId.toString() !==
      organizationId.toString()
  ) {
    throwBadRequest(
      'User belongs to another organization.',
      'USER_ORGANIZATION_MISMATCH'
    );
  }

  return user;
};

/* -------------------------------------------------------------------------- */
/* Reporting Manager                                                          */
/* -------------------------------------------------------------------------- */

const ensureReportingManager = async ({
  organizationId,
  employeeId,
  managerId,
  fieldName = 'reporting manager',
}) => {
  if (!managerId) {
    return null;
  }

  assertValidObjectId(
    managerId,
    `${fieldName} ID`
  );

  if (
    employeeId &&
    managerId.toString() ===
      employeeId.toString()
  ) {
    throwBadRequest(
      'An employee cannot report to themselves.',
      'SELF_REPORTING_NOT_ALLOWED'
    );
  }

  const manager =
    await Employee.findOne({
      _id: managerId,
      organizationId,
      deletedAt: null,
    }).lean();

  if (!manager) {
    throwNotFound(
      `${fieldName} not found in this organization.`
    );
  }

  if (manager.status !== 'ACTIVE') {
    throwBadRequest(
      `${fieldName} must be an active employee.`,
      'MANAGER_INACTIVE'
    );
  }

  return manager;
};

/**
 * Prevent circular reporting hierarchy.
 *
 * Example:
 *
 * A -> B
 * B -> C
 * C -> A
 *
 * This is rejected.
 */
const ensureNoReportingCycle = async ({
  organizationId,
  employeeId,
  managerId,
}) => {
  if (!managerId || !employeeId) {
    return;
  }

  let currentManagerId = managerId;

  const visited = new Set();

  while (currentManagerId) {
    const currentId =
      currentManagerId.toString();

    if (visited.has(currentId)) {
      throwBadRequest(
        'Circular reporting hierarchy detected.',
        'REPORTING_CYCLE_DETECTED'
      );
    }

    visited.add(currentId);

    if (
      currentId ===
      employeeId.toString()
    ) {
      throwBadRequest(
        'This reporting manager would create a circular reporting hierarchy.',
        'REPORTING_CYCLE_DETECTED'
      );
    }

    const manager =
      await Employee.findOne({
        _id: currentManagerId,
        organizationId,
        deletedAt: null,
      })
        .select(
          '_id reportingManagerId secondaryManagerId'
        )
        .lean();

    if (!manager) {
      break;
    }

    currentManagerId =
      manager.reportingManagerId || null;
  }
};

/* -------------------------------------------------------------------------- */
/* Department / Designation / Team consistency                                */
/* -------------------------------------------------------------------------- */

const ensureDepartmentDesignationConsistency =
  async ({
    departmentId,
    designationId,
  }) => {
    if (
      !departmentId ||
      !designationId
    ) {
      return;
    }

    const designation =
      await Designation.findById(
        designationId
      )
        .select('departmentId')
        .lean();

    if (!designation) {
      return;
    }

    /**
     * A designation may be organization-wide and
     * therefore have no department.
     */
    if (!designation.departmentId) {
      return;
    }

    if (
      designation.departmentId.toString() !==
      departmentId.toString()
    ) {
      throwBadRequest(
        'Selected designation does not belong to the selected department.',
        'DESIGNATION_DEPARTMENT_MISMATCH'
      );
    }
  };

const ensureTeamDepartmentConsistency =
  async ({
    teamId,
    departmentId,
  }) => {
    if (!teamId || !departmentId) {
      return;
    }

    const team =
      await Team.findById(teamId)
        .select('departmentId')
        .lean();

    if (!team) {
      return;
    }

    /**
     * Cross-functional teams may not have a department.
     */
    if (!team.departmentId) {
      return;
    }

    if (
      team.departmentId.toString() !==
      departmentId.toString()
    ) {
      throwBadRequest(
        'Selected team does not belong to the selected department.',
        'TEAM_DEPARTMENT_MISMATCH'
      );
    }
  };

/* -------------------------------------------------------------------------- */
/* User / Employee uniqueness                                                 */
/* -------------------------------------------------------------------------- */

const ensureUniqueEmployee = async ({
  organizationId,
  employeeCode,
  email,
  userId = null,
  excludeId = null,
}) => {
  const normalizedCode =
    employeeCode
      ?.trim()
      .toUpperCase();

  const normalizedEmail =
    email
      ?.trim()
      .toLowerCase();

  const conditions = [
    {
      employeeCode: normalizedCode,
    },
    {
      email: normalizedEmail,
    },
  ];

  if (userId) {
    conditions.push({
      userId,
    });
  }

  const query = {
    organizationId,
    deletedAt: null,
    $or: conditions,
  };

  if (excludeId) {
    query._id = {
      $ne: excludeId,
    };
  }

  const existing =
    await Employee.findOne(query)
      .select(
        '_id employeeCode email userId'
      )
      .lean();

  if (!existing) {
    return;
  }

  if (
    existing.employeeCode ===
    normalizedCode
  ) {
    throwConflict(
      'An employee with this employee code already exists in this organization.'
    );
  }

  if (
    existing.email ===
    normalizedEmail
  ) {
    throwConflict(
      'An employee with this email already exists in this organization.'
    );
  }

  if (
    userId &&
    existing.userId?.toString() ===
      userId.toString()
  ) {
    throwConflict(
      'This user account is already linked to an employee.'
    );
  }

  throwConflict(
    'An employee with the same identity already exists.'
  );
};

/* -------------------------------------------------------------------------- */
/* Safe population                                                            */
/* -------------------------------------------------------------------------- */

const employeePopulate = [
  {
    path: 'userId',
    select:
      'name email phone avatar status isEmailVerified',
  },
  {
    path: 'departmentId',
    select:
      'name code status',
  },
  {
    path: 'designationId',
    select:
      'name code level status',
  },
  {
    path: 'teamId',
    select:
      'name code type status',
  },
  {
    path: 'reportingManagerId',
    select:
      'employeeCode firstName middleName lastName displayName email status',
  },
  {
    path: 'secondaryManagerId',
    select:
      'employeeCode firstName middleName lastName displayName email status',
  },
  {
    path: 'skills',
    select:
      'name code category status',
  },
];

/* -------------------------------------------------------------------------- */
/* GET employees                                                              */
/* -------------------------------------------------------------------------- */

export const getEmployees = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  departmentId,
  designationId,
  teamId,
  reportingManagerId,
  employeeType,
  employmentMode,
  status,
  sortBy = 'firstName',
  sortOrder = 'asc',
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const currentPage = Math.max(
    Number(page) || 1,
    1
  );

  const currentLimit = Math.min(
    Math.max(Number(limit) || 20, 1),
    100
  );

  const skip =
    (currentPage - 1) *
    currentLimit;

  const filter = {
    organizationId,
    deletedAt: null,
  };

  if (search) {
    const escapedSearch =
      search
        .trim()
        .replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&'
        );

    filter.$or = [
      {
        employeeCode: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        firstName: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        middleName: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        lastName: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        displayName: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        email: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
    ];
  }

  if (departmentId !== undefined) {
    if (departmentId === null) {
      filter.departmentId = null;
    } else {
      assertValidObjectId(
        departmentId,
        'department ID'
      );

      filter.departmentId =
        departmentId;
    }
  }

  if (designationId !== undefined) {
    if (designationId === null) {
      filter.designationId = null;
    } else {
      assertValidObjectId(
        designationId,
        'designation ID'
      );

      filter.designationId =
        designationId;
    }
  }

  if (teamId !== undefined) {
    if (teamId === null) {
      filter.teamId = null;
    } else {
      assertValidObjectId(
        teamId,
        'team ID'
      );

      filter.teamId = teamId;
    }
  }

  if (
    reportingManagerId !==
    undefined
  ) {
    if (
      reportingManagerId === null
    ) {
      filter.reportingManagerId =
        null;
    } else {
      assertValidObjectId(
        reportingManagerId,
        'reporting manager ID'
      );

      filter.reportingManagerId =
        reportingManagerId;
    }
  }

  if (employeeType) {
    filter.employeeType =
      employeeType;
  }

  if (employmentMode) {
    filter.employmentMode =
      employmentMode;
  }

  if (status) {
    filter.status = status;
  }

  const sortMap = {
    employeeCode: 'employeeCode',
    firstName: 'firstName',
    lastName: 'lastName',
    joiningDate: 'joiningDate',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    status: 'status',
  };

  const sortField =
    sortMap[sortBy] ||
    'firstName';

  const sortDirection =
    sortOrder === 'desc'
      ? -1
      : 1;

  const sort = {
    [sortField]: sortDirection,
  };

  if (sortField !== 'employeeCode') {
    sort.employeeCode = 1;
  }

  const [employees, total] =
    await Promise.all([
      Employee.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(currentLimit)
        .populate(employeePopulate)
        .lean(),

      Employee.countDocuments(filter),
    ]);

  return {
    employees,
    pagination: {
      page: currentPage,
      limit: currentLimit,
      total,
      totalPages: Math.ceil(
        total / currentLimit
      ),
    },
  };
};

/* -------------------------------------------------------------------------- */
/* GET employee by ID                                                         */
/* -------------------------------------------------------------------------- */

export const getEmployeeById = async ({
  organizationId,
  employeeId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    employeeId,
    'employee ID'
  );

  const employee =
    await Employee.findOne({
      _id: employeeId,
      organizationId,
      deletedAt: null,
    })
      .populate(employeePopulate)
      .lean();

  if (!employee) {
    throwNotFound(
      'Employee not found.'
    );
  }

  return employee;
};

/* -------------------------------------------------------------------------- */
/* CREATE employee                                                            */
/* -------------------------------------------------------------------------- */

export const createEmployee = async ({
  organizationId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const {
    userId: linkedUserId = null,
    departmentId = null,
    designationId = null,
    teamId = null,
    reportingManagerId = null,
    secondaryManagerId = null,
    employeeCode,
    email,
    ...rest
  } = payload;

  await ensureDepartmentExists({
    organizationId,
    departmentId,
  });

  await ensureDesignationExists({
    organizationId,
    designationId,
  });

  await ensureTeamExists({
    organizationId,
    teamId,
  });

  await ensureUserExists({
    organizationId,
    userId: linkedUserId,
  });

  await ensureReportingManager({
    organizationId,
    employeeId: null,
    managerId:
      reportingManagerId,
  });

  await ensureReportingManager({
    organizationId,
    employeeId: null,
    managerId:
      secondaryManagerId,
    fieldName:
      'secondary manager',
  });

  await ensureDepartmentDesignationConsistency({
    departmentId,
    designationId,
  });

  await ensureTeamDepartmentConsistency({
    teamId,
    departmentId,
  });

  await ensureUniqueEmployee({
    organizationId,
    employeeCode,
    email,
    userId: linkedUserId,
  });

  const employeeData = {
    organizationId,

    userId: linkedUserId,

    employeeCode:
      employeeCode
        .trim()
        .toUpperCase(),

    email:
      email
        .trim()
        .toLowerCase(),

    departmentId,
    designationId,
    teamId,

    reportingManagerId,
    secondaryManagerId,

    ...rest,

    createdBy: userId,
    updatedBy: userId,
  };

  try {
    const employee =
      await Employee.create(
        employeeData
      );

    /**
     * If an existing User is linked,
     * synchronize its organization/employee
     * relationship.
     */
    if (linkedUserId) {
      await User.updateOne(
        {
          _id: linkedUserId,
          deletedAt: null,
        },
        {
          $set: {
            organizationId,
            employeeId:
              employee._id,
          },
        }
      );
    }

    return await Employee.findById(
      employee._id
    )
      .populate(employeePopulate)
      .lean();
  } catch (error) {
    if (error?.code === 11000) {
      throwConflict(
        'An employee with the same employee code, email or linked user already exists.'
      );
    }

    throw error;
  }
};

/* -------------------------------------------------------------------------- */
/* UPDATE employee                                                            */
/* -------------------------------------------------------------------------- */

export const updateEmployee = async ({
  organizationId,
  employeeId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    employeeId,
    'employee ID'
  );

  const existing =
    await Employee.findOne({
      _id: employeeId,
      organizationId,
      deletedAt: null,
    });

  if (!existing) {
    throwNotFound(
      'Employee not found.'
    );
  }

  const nextUserId =
    payload.userId !== undefined
      ? payload.userId
      : existing.userId;

  const nextDepartmentId =
    payload.departmentId !==
    undefined
      ? payload.departmentId
      : existing.departmentId;

  const nextDesignationId =
    payload.designationId !==
    undefined
      ? payload.designationId
      : existing.designationId;

  const nextTeamId =
    payload.teamId !== undefined
      ? payload.teamId
      : existing.teamId;

  const nextManagerId =
    payload.reportingManagerId !==
    undefined
      ? payload.reportingManagerId
      : existing.reportingManagerId;

  const nextSecondaryManagerId =
    payload.secondaryManagerId !==
    undefined
      ? payload.secondaryManagerId
      : existing.secondaryManagerId;

  await ensureDepartmentExists({
    organizationId,
    departmentId:
      nextDepartmentId,
  });

  await ensureDesignationExists({
    organizationId,
    designationId:
      nextDesignationId,
  });

  await ensureTeamExists({
    organizationId,
    teamId: nextTeamId,
  });

  await ensureUserExists({
    organizationId,
    userId: nextUserId,
  });

  await ensureReportingManager({
    organizationId,
    employeeId,
    managerId: nextManagerId,
  });

  await ensureReportingManager({
    organizationId,
    employeeId,
    managerId:
      nextSecondaryManagerId,
    fieldName:
      'secondary manager',
  });

  await ensureNoReportingCycle({
    organizationId,
    employeeId,
    managerId: nextManagerId,
  });

  await ensureNoReportingCycle({
    organizationId,
    employeeId,
    managerId:
      nextSecondaryManagerId,
  });

  await ensureDepartmentDesignationConsistency({
    departmentId:
      nextDepartmentId,
    designationId:
      nextDesignationId,
  });

  await ensureTeamDepartmentConsistency({
    teamId: nextTeamId,
    departmentId:
      nextDepartmentId,
  });

  await ensureUniqueEmployee({
    organizationId,

    employeeCode:
      payload.employeeCode !==
      undefined
        ? payload.employeeCode
        : existing.employeeCode,

    email:
      payload.email !== undefined
        ? payload.email
        : existing.email,

    userId: nextUserId,

    excludeId: employeeId,
  });

  const updatePayload = {
    ...payload,
    updatedBy: userId,
  };

  if (
    updatePayload.employeeCode !==
    undefined
  ) {
    updatePayload.employeeCode =
      updatePayload.employeeCode
        .trim()
        .toUpperCase();
  }

  if (
    updatePayload.email !==
    undefined
  ) {
    updatePayload.email =
      updatePayload.email
        .trim()
        .toLowerCase();
  }

  /**
   * Save previous user ID before update.
   */
  const previousUserId =
    existing.userId;

  const employee =
    await Employee.findOneAndUpdate(
      {
        _id: employeeId,
        organizationId,
        deletedAt: null,
      },
      {
        $set: updatePayload,
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate(employeePopulate);

  /**
   * Remove old User -> Employee mapping
   * if user link changed.
   */
  if (
    previousUserId &&
    (!nextUserId ||
      previousUserId.toString() !==
        nextUserId.toString())
  ) {
    await User.updateOne(
      {
        _id: previousUserId,
      },
      {
        $set: {
          employeeId: null,
        },
      }
    );
  }

  /**
   * Synchronize new User -> Employee mapping.
   */
  if (nextUserId) {
    await User.updateOne(
      {
        _id: nextUserId,
        deletedAt: null,
      },
      {
        $set: {
          organizationId,
          employeeId:
            employee._id,
        },
      }
    );
  }

  return employee.toObject();
};

/* -------------------------------------------------------------------------- */
/* UPDATE STATUS                                                              */
/* -------------------------------------------------------------------------- */

export const updateEmployeeStatus =
  async ({
    organizationId,
    employeeId,
    status,
    userId,
  }) => {
    await ensureOrganizationExists(
      organizationId
    );

    assertValidObjectId(
      employeeId,
      'employee ID'
    );

    const employee =
      await Employee.findOne({
        _id: employeeId,
        organizationId,
        deletedAt: null,
      });

    if (!employee) {
      throwNotFound(
        'Employee not found.'
      );
    }

    employee.status = status;
    employee.updatedBy = userId;

    if (
      [
        'TERMINATED',
        'RESIGNED',
      ].includes(status) &&
      !employee.exitDate
    ) {
      employee.exitDate =
        new Date();
    }

    if (
      status === 'ACTIVE' &&
      employee.exitDate
    ) {
      employee.exitDate = null;
    }

    await employee.save();

    /**
     * If employee becomes inactive,
     * suspended or exits, remove them from
     * active Team Lead responsibility.
     *
     * The Team module will be updated later
     * when team-member management is introduced.
     */

    return await Employee.findById(
      employee._id
    )
      .populate(employeePopulate)
      .lean();
  };

/* -------------------------------------------------------------------------- */
/* SOFT DELETE                                                                */
/* -------------------------------------------------------------------------- */

export const deleteEmployee = async ({
  organizationId,
  employeeId,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    employeeId,
    'employee ID'
  );

  const employee =
    await Employee.findOne({
      _id: employeeId,
      organizationId,
      deletedAt: null,
    });

  if (!employee) {
    throwNotFound(
      'Employee not found.'
    );
  }

  /**
   * Do not physically delete employee records.
   *
   * Historical project, timesheet, attendance,
   * leave and audit records may reference them.
   */
  employee.softDelete(userId);

  await employee.save();

  /**
   * Unlink from User account.
   */
  if (employee.userId) {
    await User.updateOne(
      {
        _id: employee.userId,
      },
      {
        $set: {
          employeeId: null,
        },
      }
    );
  }

  return {
    _id: employee._id,
    employeeCode:
      employee.employeeCode,
    status: employee.status,
    deletedAt:
      employee.deletedAt,
  };
};