import mongoose from 'mongoose';

import { Requirement } from '../models/requirement.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Organization } from '../../organizations/models/organization.model.js';
import { BRD } from '../../brds/models/brd.model.js';
import { Employee } from '../../employees/models/employee.model.js';

import {
  REQUIREMENT_STATUS_VALUES,
} from '../constants/requirement.constants.js';

const ensureOrganizationExists = async (
  organizationId,
  session = null
) => {
  const query = Organization.findOne({
    _id: organizationId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const organization = await query;

  if (!organization) {
    const error = new Error('Organization not found.');
    error.statusCode = 404;
    error.code = 'ORGANIZATION_NOT_FOUND';
    throw error;
  }

  return organization;
};

const ensureProjectExists = async (
  organizationId,
  projectId,
  session = null
) => {
  const isObjectId =
    mongoose.Types.ObjectId.isValid(projectId) &&
    /^[0-9a-fA-F]{24}$/.test(String(projectId));

  const filter = {
    deletedAt: null,
    ...(organizationId ? { organizationId } : {}),
    ...(isObjectId
      ? {
          $or: [{ _id: projectId }, { projectCode: projectId }, { code: projectId }],
        }
      : {
          $or: [{ projectCode: projectId }, { code: projectId }],
        }),
  };

  const query = Project.findOne(filter);

  if (session) {
    query.session(session);
  }

  const project = await query;

  if (!project) {
    const error = new Error(
      'Project not found or does not belong to this organization.'
    );

    error.statusCode = 404;
    error.code = 'PROJECT_NOT_FOUND';

    throw error;
  }

  return project;
};

const ensureBrdExists = async (
  organizationId,
  projectId,
  brdId,
  session = null
) => {
  const isObjectId =
    mongoose.Types.ObjectId.isValid(brdId) &&
    /^[0-9a-fA-F]{24}$/.test(String(brdId));

  const filter = {
    deletedAt: null,
    ...(organizationId ? { organizationId } : {}),
    ...(projectId ? { projectId } : {}),
    ...(isObjectId
      ? {
          $or: [{ _id: brdId }, { brdCode: brdId }, { code: brdId }],
        }
      : {
          $or: [{ brdCode: brdId }, { code: brdId }],
        }),
  };

  const query = BRD.findOne(filter);

  if (session) {
    query.session(session);
  }

  const brd = await query;

  if (!brd) {
    const error = new Error(
      'BRD not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'BRD_NOT_FOUND';

    throw error;
  }

  return brd;
};

const ensureEmployeeExists = async (
  organizationId,
  employeeId,
  fieldName,
  session = null
) => {
  const query = Employee.findOne({
    _id: employeeId,
    organizationId,
    deletedAt: null,
    status: 'ACTIVE',
  });

  if (session) {
    query.session(session);
  }

  const employee = await query;

  if (!employee) {
    const error = new Error(
      `${fieldName} must belong to the organization and be active.`
    );

    error.statusCode = 422;
    error.code = 'INVALID_EMPLOYEE_ASSIGNMENT';

    throw error;
  }

  return employee;
};

const ensureUniqueRequirementId = async (
  organizationId,
  requirementId,
  excludeId = null,
  session = null
) => {
  const filter = {
    organizationId,
    requirementId,
    deletedAt: null,
  };

  if (excludeId) {
    filter._id = {
      $ne: excludeId,
    };
  }

  const query = Requirement.findOne(filter);

  if (session) {
    query.session(session);
  }

  const existing = await query;

  if (existing) {
    const error = new Error(
      `Requirement ID "${requirementId}" already exists in this organization.`
    );

    error.statusCode = 409;
    error.code = 'REQUIREMENT_ID_ALREADY_EXISTS';

    throw error;
  }
};

const validateRequirementAssignments = async (
  data,
  session = null
) => {
  if (data.requesterId) {
    await ensureEmployeeExists(
      data.organizationId,
      data.requesterId,
      'Requester',
      session
    );
  }

  if (data.ownerId) {
    await ensureEmployeeExists(
      data.organizationId,
      data.ownerId,
      'Owner',
      session
    );
  }

  if (data.baId) {
    await ensureEmployeeExists(
      data.organizationId,
      data.baId,
      'Business Analyst',
      session
    );
  }
};

const populateRequirement = (query) => {
  return query
    .populate({
      path: 'projectId',
      select: 'name projectCode projectName status',
    })
    .populate({
      path: 'brdId',
      select: 'title brdCode code version approvalStatus ownerId',
    })
    .populate({
      path: 'requesterId',
      select: 'employeeCode displayName firstName lastName email',
    })
    .populate({
      path: 'ownerId',
      select: 'employeeCode displayName firstName lastName email',
    })
    .populate({
      path: 'baId',
      select: 'employeeCode displayName firstName lastName email',
    })
    .populate({
      path: 'createdBy',
      select: 'name email',
    })
    .populate({
      path: 'updatedBy',
      select: 'name email',
    });
};

export const listRequirements = async (filters) => {
  const {
    organizationId,
    projectId,
    brdId,
    status,
    type,
    module,
    priority,
    ownerId,
    requesterId,
    clientInternal,
    search,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = filters;

  const query = {
    organizationId,
    deletedAt: null,
  };

  if (projectId) query.projectId = projectId;
  if (brdId) query.brdId = brdId;
  if (status) query.status = status;
  if (type) query.type = type;
  if (module) query.module = module;
  if (priority) query.priority = priority;
  if (ownerId) query.ownerId = ownerId;
  if (requesterId) query.requesterId = requesterId;
  if (clientInternal) query.clientInternal = clientInternal;

  if (search) {
    query.$or = [
      {
        requirementId: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        title: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        module: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        description: {
          $regex: search,
          $options: 'i',
        },
      },
    ];
  }

  const skip = (page - 1) * limit;

  const sort = {
    [sortBy]: sortOrder === 'asc' ? 1 : -1,
  };

  const [items, total] = await Promise.all([
    populateRequirement(
      Requirement.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
    ),

    Requirement.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};

const findRequirementFilter = (organizationId, requirementId) => {
  const isObjectId =
    mongoose.Types.ObjectId.isValid(requirementId) &&
    /^[0-9a-fA-F]{24}$/.test(String(requirementId));
  return {
    deletedAt: null,
    ...(organizationId ? { organizationId } : {}),
    ...(isObjectId
      ? {
          $or: [
            { _id: requirementId },
            { requirementId: requirementId },
            { reqCode: requirementId },
            { code: requirementId },
          ],
        }
      : {
          $or: [
            { requirementId: requirementId },
            { reqCode: requirementId },
            { code: requirementId },
          ],
        }),
  };
};

export const getNextRequirementCode = async ({ organizationId } = {}) => {
  const filter = {
    deletedAt: null,
    ...(organizationId ? { organizationId } : {}),
  };

  const reqs = await Requirement.find(filter)
    .select('requirementId')
    .lean();

  const totalCount = reqs.length;
  const existingCodes = new Set(
    reqs.map((r) => String(r.requirementId || '').trim().toUpperCase())
  );

  let sequence = totalCount + 1;
  let nextCode = `REQ-${String(sequence).padStart(5, '0')}`;

  while (existingCodes.has(nextCode)) {
    sequence++;
    nextCode = `REQ-${String(sequence).padStart(5, '0')}`;
  }

  return {
    nextCode,
    totalRequirements: totalCount,
    sequence,
  };
};

export const getRequirementById = async (
  organizationId,
  requirementId
) => {
  const query = Requirement.findOne(
    findRequirementFilter(organizationId, requirementId)
  );

  const requirement = await populateRequirement(query);

  if (!requirement) {
    const error = new Error('Requirement not found.');
    error.statusCode = 404;
    error.code = 'REQUIREMENT_NOT_FOUND';
    throw error;
  }

  return requirement;
};

export const createRequirement = async (data, userId) => {
  const executeCreate = async (session = null) => {
    await ensureOrganizationExists(
      data.organizationId,
      session
    );

    const project = await ensureProjectExists(
      data.organizationId,
      data.projectId,
      session
    );

    const brd = await ensureBrdExists(
      data.organizationId,
      project._id,
      data.brdId,
      session
    );

    let resolvedReqId = data.requirementId ? String(data.requirementId).trim().toUpperCase() : '';
    if (!resolvedReqId) {
      const nextCodeInfo = await getNextRequirementCode({ organizationId: data.organizationId });
      resolvedReqId = nextCodeInfo.nextCode;
    }

    await ensureUniqueRequirementId(
      data.organizationId,
      resolvedReqId,
      null,
      session
    );

    await validateRequirementAssignments(
      data,
      session
    );

    const createOpts = session ? { session } : {};
    const [requirement] = await Requirement.create(
      [
        {
          ...data,
          projectId: project._id,
          brdId: brd._id,
          requirementId: resolvedReqId,
          createdBy: userId,
        },
      ],
      createOpts
    );

    return requirement;
  };

  let createdRequirement;
  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        createdRequirement = await executeCreate(session);
      });
    } catch (txErr) {
      if (
        txErr?.message?.includes('replica set member') ||
        txErr?.message?.includes('Transaction numbers')
      ) {
        createdRequirement = await executeCreate(null);
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession().catch(() => {});
    }
  } catch (err) {
    if (
      err?.message?.includes('replica set member') ||
      err?.message?.includes('Transaction numbers')
    ) {
      createdRequirement = await executeCreate(null);
    } else {
      throw err;
    }
  }

  return getRequirementById(
    data.organizationId,
    createdRequirement._id
  );
};

export const updateRequirement = async (
  organizationId,
  requirementId,
  data,
  userId
) => {
  const executeUpdate = async (session = null) => {
    const query = Requirement.findOne(
      findRequirementFilter(organizationId, requirementId)
    );
    if (session) query.session(session);
    const requirement = await query;

    if (!requirement) {
      const error = new Error(
        'Requirement not found.'
      );

      error.statusCode = 404;
      error.code = 'REQUIREMENT_NOT_FOUND';

      throw error;
    }

    if (data.requesterId) {
      await ensureEmployeeExists(
        organizationId,
        data.requesterId,
        'Requester',
        session
      );
    }

    if (data.ownerId) {
      await ensureEmployeeExists(
        organizationId,
        data.ownerId,
        'Owner',
        session
      );
    }

    if (data.baId) {
      await ensureEmployeeExists(
        organizationId,
        data.baId,
        'Business Analyst',
        session
      );
    }

    const updateOpts = session ? { session } : {};
    await requirement.updateOne(
      {
        $set: {
          ...data,
          updatedBy: userId,
        },
      },
      updateOpts
    );

    return requirement._id;
  };

  let updatedId;
  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        updatedId = await executeUpdate(session);
      });
    } catch (txErr) {
      if (
        txErr?.message?.includes('replica set member') ||
        txErr?.message?.includes('Transaction numbers')
      ) {
        updatedId = await executeUpdate(null);
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession().catch(() => {});
    }
  } catch (err) {
    if (
      err?.message?.includes('replica set member') ||
      err?.message?.includes('Transaction numbers')
    ) {
      updatedId = await executeUpdate(null);
    } else {
      throw err;
    }
  }

  return getRequirementById(
    organizationId,
    updatedId
  );
};

export const updateRequirementStatus = async (
  organizationId,
  requirementId,
  status,
  userId
) => {
  if (!REQUIREMENT_STATUS_VALUES.includes(status)) {
    const error = new Error(
      'Invalid requirement status.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_REQUIREMENT_STATUS';

    throw error;
  }

  const requirement = await Requirement.findOne(
    findRequirementFilter(organizationId, requirementId)
  );

  if (!requirement) {
    const error = new Error(
      'Requirement not found.'
    );

    error.statusCode = 404;
    error.code = 'REQUIREMENT_NOT_FOUND';

    throw error;
  }

  requirement.status = status;
  requirement.updatedBy = userId;

  await requirement.save();

  return getRequirementById(
    organizationId,
    requirement._id
  );
};

export const getRequirementTraceability = async (
  organizationId,
  requirementId
) => {
  const requirement = await getRequirementById(
    organizationId,
    requirementId
  );

  return {
    requirementId: requirement.requirementId,
    project: requirement.projectId,
    brd: requirement.brdId,
    dependencies: requirement.dependencies,
    relatedTasks: requirement.relatedTasks,
    relatedBugs: requirement.relatedBugs,
    relatedCR: requirement.relatedCR,
    acceptanceCriteria:
      requirement.acceptanceCriteria,
    status: requirement.status,
    version: requirement.version,
    approvalStatus: requirement.approvalStatus,
  };
};

export const deleteRequirement = async (
  organizationId,
  requirementId,
  userId
) => {
  const requirement = await Requirement.findOne(
    findRequirementFilter(organizationId, requirementId)
  );

  if (!requirement) {
    const error = new Error(
      'Requirement not found.'
    );

    error.statusCode = 404;
    error.code = 'REQUIREMENT_NOT_FOUND';

    throw error;
  }

  requirement.deletedAt = new Date();
  requirement.deletedBy = userId;
  requirement.updatedBy = userId;

  await requirement.save();

  return {
    id: requirement._id,
    deleted: true,
  };
};