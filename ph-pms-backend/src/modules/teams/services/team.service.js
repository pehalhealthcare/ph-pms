import mongoose from 'mongoose';

import { Team } from '../models/team.model.js';
import { Department } from '../../departments/models/department.model.js';
import { Organization } from '../../organizations/models/organization.model.js';

const { Types } = mongoose;

const assertValidObjectId = (
  value,
  fieldName = 'ID'
) => {
  if (!Types.ObjectId.isValid(value)) {
    const error = new Error(
      `Invalid ${fieldName}.`
    );

    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_ID';

    throw error;
  }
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
    const error = new Error(
      'Team cannot be assigned to an inactive department.'
    );

    error.statusCode = 400;
    error.code = 'DEPARTMENT_INACTIVE';

    throw error;
  }

  return department;
};

/**
 * Employee validation is intentionally isolated.
 *
 * Employee model will be implemented next.
 * Once Employee exists, this function will verify:
 * - employee belongs to same organization
 * - employee is active
 * - employee can act as team lead
 */
const ensureTeamLeadExists = async ({
  organizationId,
  teamLeadEmployeeId,
}) => {
  if (!teamLeadEmployeeId) {
    return null;
  }

  assertValidObjectId(
    teamLeadEmployeeId,
    'team lead employee ID'
  );

  /**
   * Employee module is not created yet.
   *
   * Do not query an unregistered Employee model here.
   * This validation will be activated when Employee
   * module is implemented.
   */
  return teamLeadEmployeeId;
};

const ensureUniqueTeam = async ({
  organizationId,
  name,
  code,
  excludeId = null,
}) => {
  const normalizedName =
    typeof name === 'string'
      ? name.trim()
      : name;

  const normalizedCode =
    typeof code === 'string'
      ? code.trim().toUpperCase()
      : code;

  const query = {
    organizationId,
    deletedAt: null,

    $or: [
      {
        name: normalizedName,
      },
      {
        code: normalizedCode,
      },
    ],
  };

  if (excludeId) {
    query._id = {
      $ne: excludeId,
    };
  }

  const existing =
    await Team.findOne(query)
      .select('_id name code')
      .lean();

  if (!existing) {
    return;
  }

  if (
    existing.name?.toLowerCase() ===
    normalizedName?.toLowerCase()
  ) {
    throwConflict(
      'A team with this name already exists in this organization.'
    );
  }

  if (
    existing.code?.toUpperCase() ===
    normalizedCode?.toUpperCase()
  ) {
    throwConflict(
      'A team with this code already exists in this organization.'
    );
  }

  throwConflict(
    'A team with the same name or code already exists.'
  );
};

/**
 * GET teams.
 */
export const getTeams = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  departmentId,
  type,
  status,
  teamLeadEmployeeId,
  sortBy = 'displayOrder',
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
    (currentPage - 1) * currentLimit;

  const filter = {
    organizationId,
    deletedAt: null,
  };

  if (search) {
    const escapedSearch = search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    filter.$or = [
      {
        name: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        code: {
          $regex: escapedSearch,
          $options: 'i',
        },
      },
      {
        description: {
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

  if (type) {
    filter.type = type;
  }

  if (status) {
    filter.status = status;
  }

  if (teamLeadEmployeeId !== undefined) {
    if (teamLeadEmployeeId === null) {
      filter.teamLeadEmployeeId = null;
    } else {
      assertValidObjectId(
        teamLeadEmployeeId,
        'team lead employee ID'
      );

      filter.teamLeadEmployeeId =
        teamLeadEmployeeId;
    }
  }

  const sortMap = {
    name: 'name',
    code: 'code',
    displayOrder: 'displayOrder',
    type: 'type',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    status: 'status',
  };

  const sortField =
    sortMap[sortBy] || 'displayOrder';

  const sortDirection =
    sortOrder === 'desc' ? -1 : 1;

  const sort = {
    [sortField]: sortDirection,
  };

  if (sortField !== 'name') {
    sort.name = 1;
  }

  const [teams, total] =
    await Promise.all([
      Team.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(currentLimit)
        .populate({
          path: 'departmentId',
          select: 'name code status',
        })
        .populate({
          path: 'teamLeadEmployeeId',
          select:
            'name employeeCode email status',
        })
        .lean(),

      Team.countDocuments(filter),
    ]);

  return {
    teams,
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

/**
 * GET single team.
 */
export const getTeamById = async ({
  organizationId,
  teamId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    teamId,
    'team ID'
  );

  const team =
    await Team.findOne({
      _id: teamId,
      organizationId,
      deletedAt: null,
    })
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .populate({
        path: 'teamLeadEmployeeId',
        select:
          'name employeeCode email status',
      })
      .lean();

  if (!team) {
    throwNotFound(
      'Team not found.'
    );
  }

  return team;
};

/**
 * CREATE team.
 */
export const createTeam = async ({
  organizationId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const {
    departmentId = null,
    teamLeadEmployeeId = null,
    name,
    code,
    ...rest
  } = payload;

  await ensureDepartmentExists({
    organizationId,
    departmentId,
  });

  await ensureTeamLeadExists({
    organizationId,
    teamLeadEmployeeId,
  });

  await ensureUniqueTeam({
    organizationId,
    name,
    code,
  });

  try {
    const team = await Team.create({
      organizationId,
      departmentId,
      teamLeadEmployeeId,
      name: name.trim(),
      code: code.trim().toUpperCase(),
      ...rest,
      createdBy: userId,
      updatedBy: userId,
    });

    return await Team.findById(
      team._id
    )
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .populate({
        path: 'teamLeadEmployeeId',
        select:
          'name employeeCode email status',
      })
      .lean();
  } catch (error) {
    if (error?.code === 11000) {
      throwConflict(
        'A team with this name or code already exists in this organization.'
      );
    }

    throw error;
  }
};

/**
 * UPDATE team.
 */
export const updateTeam = async ({
  organizationId,
  teamId,
  payload,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    teamId,
    'team ID'
  );

  const existing =
    await Team.findOne({
      _id: teamId,
      organizationId,
      deletedAt: null,
    });

  if (!existing) {
    throwNotFound(
      'Team not found.'
    );
  }

  const nextDepartmentId =
    payload.departmentId !== undefined
      ? payload.departmentId
      : existing.departmentId;

  const nextTeamLeadId =
    payload.teamLeadEmployeeId !== undefined
      ? payload.teamLeadEmployeeId
      : existing.teamLeadEmployeeId;

  await ensureDepartmentExists({
    organizationId,
    departmentId: nextDepartmentId,
  });

  await ensureTeamLeadExists({
    organizationId,
    teamLeadEmployeeId:
      nextTeamLeadId,
  });

  await ensureUniqueTeam({
    organizationId,
    name:
      payload.name !== undefined
        ? payload.name
        : existing.name,
    code:
      payload.code !== undefined
        ? payload.code
        : existing.code,
    excludeId: teamId,
  });

  const updatePayload = {
    ...payload,
    updatedBy: userId,
  };

  if (updatePayload.name !== undefined) {
    updatePayload.name =
      updatePayload.name.trim();
  }

  if (updatePayload.code !== undefined) {
    updatePayload.code =
      updatePayload.code
        .trim()
        .toUpperCase();
  }

  const team =
    await Team.findOneAndUpdate(
      {
        _id: teamId,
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
      .populate({
        path: 'departmentId',
        select: 'name code status',
      })
      .populate({
        path: 'teamLeadEmployeeId',
        select:
          'name employeeCode email status',
      });

  return team.toObject();
};

/**
 * UPDATE team status.
 */
export const updateTeamStatus = async ({
  organizationId,
  teamId,
  status,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    teamId,
    'team ID'
  );

  const team =
    await Team.findOne({
      _id: teamId,
      organizationId,
      deletedAt: null,
    });

  if (!team) {
    throwNotFound(
      'Team not found.'
    );
  }

  team.status = status;
  team.updatedBy = userId;

  if (status !== 'ARCHIVED') {
    team.deletedAt = null;
    team.deletedBy = null;
  }

  await team.save();

  return await Team.findById(
    team._id
  )
    .populate({
      path: 'departmentId',
      select: 'name code status',
    })
    .populate({
      path: 'teamLeadEmployeeId',
      select:
        'name employeeCode email status',
    })
    .lean();
};

/**
 * SOFT DELETE team.
 */
export const deleteTeam = async ({
  organizationId,
  teamId,
  userId,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  assertValidObjectId(
    teamId,
    'team ID'
  );

  const team =
    await Team.findOne({
      _id: teamId,
      organizationId,
      deletedAt: null,
    });

  if (!team) {
    throwNotFound(
      'Team not found.'
    );
  }

  team.softDelete(userId);

  await team.save();

  return {
    _id: team._id,
    status: team.status,
    deletedAt: team.deletedAt,
  };
};