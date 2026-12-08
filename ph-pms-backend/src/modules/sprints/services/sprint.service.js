import mongoose from 'mongoose';

import { Sprint } from '../models/sprint.model.js';

import { Organization } from '../../organizations/models/organization.model.js';

import { Project } from '../../projects/models/project.model.js';

import { Milestone } from '../../milestones/models/milestone.model.js';

import {
  SPRINT_STATUS_VALUES,
} from '../constants/sprint.constants.js';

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
    const error = new Error(
      'Organization not found.'
    );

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
  const query = Project.findOne({
    _id: projectId,
    organizationId,
    deletedAt: null,
  });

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

const ensureMilestoneExists = async (
  organizationId,
  projectId,
  milestoneId,
  session = null
) => {
  const query = Milestone.findOne({
    _id: milestoneId,
    organizationId,
    projectId,
    deletedAt: null,
  });

  if (session) {
    query.session(session);
  }

  const milestone = await query;

  if (!milestone) {
    const error = new Error(
      'Milestone not found or does not belong to this project.'
    );

    error.statusCode = 404;
    error.code = 'MILESTONE_NOT_FOUND';

    throw error;
  }

  return milestone;
};

const populateSprint = (query) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName status projectHealth',
    })
    .populate({
      path: 'milestoneId',
      select: 'name title milestoneCode weight projectId',
    })
    .populate({
      path: 'ownerId',
      select: 'name email displayName',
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

const findSprintQuery = (organizationId, sprintId) => {
  const query = { deletedAt: null };
  if (organizationId) {
    query.organizationId = organizationId;
  }
  if (mongoose.Types.ObjectId.isValid(sprintId)) {
    query.$or = [{ _id: sprintId }, { sprintCode: sprintId }];
  } else {
    query.sprintCode = sprintId;
  }
  return query;
};

export const getNextSprintCode = async (organizationId) => {
  const query = { deletedAt: null };
  if (organizationId) {
    query.organizationId = organizationId;
  }
  const count = await Sprint.countDocuments(query);
  const nextCode = `SPR-${String(count + 1).padStart(4, '0')}`;
  return { nextCode, totalSprints: count, sequence: count + 1 };
};

export const listSprints = async (filters) => {
  const {
    organizationId,
    projectId,
    milestoneId,
    status,
    search,
    page = 1,
    limit = 20,
    sortBy = 'startDate',
    sortOrder = 'asc',
  } = filters;

  const query = {
    deletedAt: null,
  };

  if (organizationId) {
    query.organizationId = organizationId;
  }

  if (projectId) {
    query.projectId = projectId;
  }

  if (milestoneId) {
    query.milestoneId = milestoneId;
  }

  if (status) {
    query.status = status;
  }

  if (search) {
    query.$or = [
      {
        name: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        sprintCode: {
          $regex: search,
          $options: 'i',
        },
      },
      {
        goal: {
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
    populateSprint(
      Sprint.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limit)
    ),

    Sprint.countDocuments(query),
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

export const getSprintById = async (
  organizationId,
  sprintId
) => {
  const query = Sprint.findOne(
    findSprintQuery(organizationId, sprintId)
  );

  const sprint = await populateSprint(query);

  if (!sprint) {
    const error = new Error(
      'Sprint not found.'
    );

    error.statusCode = 404;
    error.code = 'SPRINT_NOT_FOUND';

    throw error;
  }

  return sprint;
};

export const createSprint = async (
  data,
  userId
) => {
  let sprintCode = data.sprintCode;
  if (!sprintCode) {
    const count = await Sprint.countDocuments({
      organizationId: data.organizationId,
      projectId: data.projectId,
    });
    sprintCode = `SPR-${String(count + 1).padStart(3, '0')}`;
  }

  const executeCreate = async (session = null) => {
    await ensureOrganizationExists(
      data.organizationId,
      session
    );

    await ensureProjectExists(
      data.organizationId,
      data.projectId,
      session
    );

    if (data.milestoneId) {
      await ensureMilestoneExists(
        data.organizationId,
        data.projectId,
        data.milestoneId,
        session
      );
    }

    const sprintPayload = {
      ...data,
      sprintCode,
      createdBy: userId,
    };

    if (session) {
      const [sprint] = await Sprint.create(
        [sprintPayload],
        {
          session,
        }
      );
      return sprint;
    } else {
      const sprint = await Sprint.create(sprintPayload);
      return sprint;
    }
  };

  let createdSprint = null;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    createdSprint = await executeCreate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      createdSprint = await executeCreate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  return getSprintById(
    data.organizationId,
    createdSprint._id
  );
};

export const updateSprint = async (
  organizationId,
  sprintId,
  data,
  userId
) => {
  const executeUpdate = async (session = null) => {
    const query = Sprint.findOne(
      findSprintQuery(organizationId, sprintId)
    );

    if (session) {
      query.session(session);
    }

    const sprint = await query;

    if (!sprint) {
      const error = new Error(
        'Sprint not found.'
      );

      error.statusCode = 404;
      error.code = 'SPRINT_NOT_FOUND';

      throw error;
    }

    const startDate =
      data.startDate ??
      sprint.startDate;

    const endDate =
      data.endDate ??
      sprint.endDate;

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      const error = new Error(
        'End date cannot be before start date.'
      );

      error.statusCode = 422;
      error.code = 'INVALID_SPRINT_DATE_RANGE';

      throw error;
    }

    if (data.milestoneId) {
      await ensureMilestoneExists(
        organizationId || sprint.organizationId,
        sprint.projectId,
        data.milestoneId,
        session
      );
    }

    const updatePayload = {
      ...data,
      updatedBy: userId,
    };

    if (session) {
      await sprint.updateOne(
        {
          $set: updatePayload,
        },
        {
          session,
        }
      );
    } else {
      await sprint.updateOne({
        $set: updatePayload,
      });
    }

    return sprint._id;
  };

  let updatedId = null;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    updatedId = await executeUpdate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      updatedId = await executeUpdate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  return getSprintById(
    organizationId,
    updatedId
  );
};

export const updateSprintStatus = async (
  organizationId,
  sprintId,
  status,
  userId
) => {
  if (!SPRINT_STATUS_VALUES.includes(status)) {
    const error = new Error(
      'Invalid sprint status.'
    );

    error.statusCode = 422;
    error.code = 'INVALID_SPRINT_STATUS';

    throw error;
  }

  const sprint = await Sprint.findOne(
    findSprintQuery(organizationId, sprintId)
  );

  if (!sprint) {
    const error = new Error(
      'Sprint not found.'
    );

    error.statusCode = 404;
    error.code = 'SPRINT_NOT_FOUND';

    throw error;
  }

  sprint.status = status;
  sprint.updatedBy = userId;

  await sprint.save();

  return getSprintById(
    organizationId || sprint.organizationId,
    sprint._id
  );
};

export const deleteSprint = async (
  organizationId,
  sprintId,
  userId
) => {
  const sprint = await Sprint.findOne(
    findSprintQuery(organizationId, sprintId)
  );

  if (!sprint) {
    const error = new Error(
      'Sprint not found.'
    );

    error.statusCode = 404;
    error.code = 'SPRINT_NOT_FOUND';

    throw error;
  }

  sprint.deletedAt = new Date();
  sprint.deletedBy = userId;
  sprint.updatedBy = userId;

  await sprint.save();

  return {
    id: sprint._id,
    deleted: true,
  };
};