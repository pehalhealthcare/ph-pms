import mongoose from 'mongoose';

import { Milestone } from '../models/milestone.model.js';
import { Project } from '../../projects/models/project.model.js';
import { Organization } from '../../organizations/models/organization.model.js';

const { Types } = mongoose;


/**
 * ---------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------
 */

const ensureObjectId = (value, fieldName) => {
  if (!value || !Types.ObjectId.isValid(value)) {
    const error = new Error(`Invalid ${fieldName}.`);
    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_ID';
    throw error;
  }

  return new Types.ObjectId(value);
};


const ensureOrganizationExists = async ({
  organizationId,
  session = null,
}) => {
  const organization = await Organization.findOne({
    _id: organizationId,
    deletedAt: null,
  })
    .session(session)
    .lean();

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


const ensureProjectExists = async ({
  organizationId,
  projectId,
  session = null,
}) => {
  const project = await Project.findOne({
    _id: projectId,
    organizationId,
    deletedAt: null,
  })
    .session(session)
    .lean();

  if (!project) {
    const error = new Error(
      'Project not found in the selected organization.'
    );

    error.statusCode = 404;
    error.code = 'PROJECT_NOT_FOUND';

    throw error;
  }

  return project;
};


/**
 * ---------------------------------------------------------
 * Weight Validation
 * ---------------------------------------------------------
 *
 * BRD rule:
 * Project milestone weights must total 100%.
 *
 * This is a database-level cross-record rule,
 * so it cannot be handled by Zod alone.
 */

const getProjectWeightTotal = async ({
  organizationId,
  projectId,
  excludeMilestoneId = null,
  session = null,
}) => {
  const match = {
    organizationId,
    projectId,
    deletedAt: null,
  };

  if (excludeMilestoneId) {
    match._id = {
      $ne: excludeMilestoneId,
    };
  }

  const result = await Milestone.aggregate([
    {
      $match: match,
    },
    {
      $group: {
        _id: null,
        totalWeight: {
          $sum: '$weight',
        },
      },
    },
  ]).session(session);

  return Number(
    result[0]?.totalWeight || 0
  );
};


const validateFinalProjectWeight = async ({
  organizationId,
  projectId,
  newWeight,
  excludeMilestoneId = null,
  session = null,
}) => {
  const existingWeight =
    await getProjectWeightTotal({
      organizationId,
      projectId,
      excludeMilestoneId,
      session,
    });

  const finalWeight =
    Number(existingWeight) +
    Number(newWeight);

  if (finalWeight > 100) {
    const error = new Error(
      `Total milestone weight for this project cannot exceed 100%. Current total after this operation would be ${finalWeight}%.`
    );

    error.statusCode = 422;
    error.code = 'MILESTONE_WEIGHT_TOTAL_EXCEEDED';

    throw error;
  }

  return finalWeight;
};


/**
 * ---------------------------------------------------------
 * Populate
 * ---------------------------------------------------------
 */

const milestonePopulate = (query) => {
  return query
    .populate({
      path: 'projectId',
      select: 'projectCode projectName clientId status',
      populate: {
        path: 'clientId',
        select: 'displayName legalName companyName clientCode',
      },
    })
    .populate({
      path: 'ownerId',
      select: 'employeeCode displayName email name status',
    })
    .populate({
      path: 'createdBy',
      select: 'name email',
    })
    .populate({
      path: 'updatedBy',
      select: 'name email',
    })
    .populate({
      path: 'deletedBy',
      select: 'name email',
    });
};


/**
 * ---------------------------------------------------------
 * Next Milestone Code Auto-Generator
 * ---------------------------------------------------------
 */

export const getNextMilestoneCode = async ({ organizationId }) => {
  const organizationObjectId = ensureObjectId(
    organizationId,
    'organizationId'
  );
  await ensureOrganizationExists({ organizationId: organizationObjectId });

  const milestones = await Milestone.find({
    organizationId: organizationObjectId,
    deletedAt: null,
  })
    .select('milestoneCode')
    .lean();

  const totalCount = milestones.length;
  const existingCodes = new Set(
    milestones.map((m) => String(m.milestoneCode || '').trim().toUpperCase())
  );

  let seq = totalCount + 1;
  let code = `MLS-${String(seq).padStart(5, '0')}`;
  while (existingCodes.has(code)) {
    seq += 1;
    code = `MLS-${String(seq).padStart(5, '0')}`;
  }

  return {
    nextCode: code,
    totalMilestones: totalCount,
    sequence: seq,
  };
};


/**
 * ---------------------------------------------------------
 * Normalize
 * ---------------------------------------------------------
 */

const normalizeMilestoneData = ({
  organizationId,
  projectId,
  name,
  title,
  milestoneCode,
  weight,
  description,
  status,
  priority,
  type,
  module,
  progress,
  startDate,
  plannedStart,
  dueDate,
  plannedEnd,
  completedAt,
  actualEnd,
  budget,
  ownerId,
  ownerName,
  businessObjective,
  acceptanceCriteria,
  businessRules,
  dependencies,
  requestedBy,
  notes,
  userId,
}) => {
  const finalName = (name || title || 'New Milestone').trim();
  const resolvedStartDate = startDate || plannedStart ? new Date(startDate || plannedStart) : null;
  const resolvedDueDate = dueDate || plannedEnd ? new Date(dueDate || plannedEnd) : null;
  const resolvedCompletedAt = completedAt || actualEnd ? new Date(completedAt || actualEnd) : null;

  return {
    organizationId,
    projectId,
    name: finalName,
    milestoneCode: milestoneCode || null,
    weight: weight !== undefined && weight !== null && !isNaN(Number(weight)) ? Number(weight) : 10,
    description: description ? String(description).trim() : '',
    status: status ? String(status).trim() : 'Upcoming',
    priority: priority ? String(priority).trim() : 'Medium',
    type: type ? String(type).trim() : 'Phase',
    module: module ? String(module).trim() : '',
    progress: progress !== undefined && !isNaN(Number(progress)) ? Number(progress) : 0,
    startDate: resolvedStartDate,
    dueDate: resolvedDueDate,
    completedAt: resolvedCompletedAt,
    budget: budget !== undefined && !isNaN(Number(budget)) ? Number(budget) : 0,
    ownerId: ownerId && Types.ObjectId.isValid(ownerId) ? new Types.ObjectId(ownerId) : null,
    ownerName: ownerName ? String(ownerName).trim() : '',
    businessObjective: businessObjective ? String(businessObjective).trim() : '',
    acceptanceCriteria: acceptanceCriteria ? String(acceptanceCriteria).trim() : '',
    businessRules: businessRules ? String(businessRules).trim() : '',
    dependencies: dependencies ? String(dependencies).trim() : '',
    requestedBy: requestedBy ? String(requestedBy).trim() : '',
    notes: notes ? String(notes).trim() : '',
    createdBy: userId,
    updatedBy: userId,
  };
};


/**
 * ---------------------------------------------------------
 * List Milestones
 * ---------------------------------------------------------
 */

export const listMilestones = async ({
  organizationId,
  projectId,
  search,
  page = 1,
  limit = 20,
  sortBy = 'createdAt',
  sortOrder = 'asc',
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  let projectObjectId = null;
  if (projectId) {
    projectObjectId = ensureObjectId(projectId, 'projectId');
    await ensureProjectExists({
      organizationId: organizationObjectId,
      projectId: projectObjectId,
    });
  }

  await ensureOrganizationExists({
    organizationId: organizationObjectId,
  });

  const filter = {
    organizationId: organizationObjectId,
    deletedAt: null,
  };

  if (projectObjectId) {
    filter.projectId = projectObjectId;
  }

  if (search) {
    filter.name = {
      $regex: search.trim(),
      $options: 'i',
    };
  }

  const skip =
    (Number(page) - 1) *
    Number(limit);

  const sort = {
    [sortBy]:
      sortOrder === 'desc'
        ? -1
        : 1,
  };

  const [items, total] =
    await Promise.all([
      milestonePopulate(
        Milestone.find(filter)
      )
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .lean(),

      Milestone.countDocuments(filter),
    ]);

  return {
    items,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages:
        Math.ceil(
          total / Number(limit)
        ),
    },
  };
};


/**
 * ---------------------------------------------------------
 * Get Milestone By ID
 * ---------------------------------------------------------
 */

export const getMilestoneById = async ({
  organizationId,
  milestoneId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const filter = {
    organizationId: organizationObjectId,
    deletedAt: null,
  };

  if (Types.ObjectId.isValid(milestoneId) && String(milestoneId).length === 24) {
    filter._id = new Types.ObjectId(milestoneId);
  } else {
    filter.milestoneCode = String(milestoneId).trim().toUpperCase();
  }

  const milestone =
    await milestonePopulate(
      Milestone.findOne(filter)
    ).lean();

  if (!milestone) {
    const error = new Error(
      'Milestone not found.'
    );

    error.statusCode = 404;
    error.code = 'MILESTONE_NOT_FOUND';

    throw error;
  }

  return milestone;
};


/**
 * ---------------------------------------------------------
 * Create Milestone
 * ---------------------------------------------------------
 */

export const createMilestone = async ({
  organizationId,
  projectId,
  name,
  title,
  milestoneCode,
  weight,
  description,
  status,
  priority,
  type,
  module,
  progress,
  startDate,
  plannedStart,
  dueDate,
  plannedEnd,
  completedAt,
  actualEnd,
  budget,
  ownerId,
  owner,
  ownerName,
  businessObjective,
  acceptanceCriteria,
  businessRules,
  dependencies,
  requestedBy,
  notes,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const projectObjectId =
    ensureObjectId(
      projectId,
      'projectId'
    );

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  await ensureOrganizationExists({
    organizationId:
      organizationObjectId,
  });

  await ensureProjectExists({
    organizationId:
      organizationObjectId,
    projectId:
      projectObjectId,
  });

  let resolvedCode = milestoneCode ? String(milestoneCode).trim().toUpperCase() : '';
  if (!resolvedCode) {
    const nextInfo = await getNextMilestoneCode({ organizationId: organizationObjectId });
    resolvedCode = nextInfo.nextCode;
  }

  const executeCreate = async (txSession = null) => {
    const opts = txSession ? { session: txSession } : {};

    const numWeight = weight !== undefined && weight !== null && !isNaN(Number(weight)) ? Number(weight) : 10;

    const milestoneData = normalizeMilestoneData({
      organizationId: organizationObjectId,
      projectId: projectObjectId,
      name,
      title,
      milestoneCode: resolvedCode,
      weight: numWeight,
      description,
      status,
      priority,
      type,
      module,
      progress,
      startDate,
      plannedStart,
      dueDate,
      plannedEnd,
      completedAt,
      actualEnd,
      budget,
      ownerId,
      ownerName: ownerName || (typeof owner === 'string' ? owner : (owner?.name || '')),
      businessObjective,
      acceptanceCriteria,
      businessRules,
      dependencies,
      requestedBy,
      notes,
      userId: userObjectId,
    });

    const [milestone] = await Milestone.create(
      [milestoneData],
      opts
    );

    return milestone;
  };

  let createdMilestone = null;
  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    createdMilestone = await executeCreate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      createdMilestone = await executeCreate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession().catch(() => {});
  }

  return getMilestoneById({
    organizationId: organizationObjectId,
    milestoneId: createdMilestone._id,
  });
};


/**
 * ---------------------------------------------------------
 * Update Milestone
 * ---------------------------------------------------------
 */

export const updateMilestone = async ({
  organizationId,
  milestoneId,
  name,
  title,
  milestoneCode,
  weight,
  description,
  status,
  priority,
  type,
  module,
  progress,
  startDate,
  plannedStart,
  dueDate,
  plannedEnd,
  completedAt,
  actualEnd,
  budget,
  ownerId,
  ownerName,
  businessObjective,
  acceptanceCriteria,
  businessRules,
  dependencies,
  requestedBy,
  notes,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const lookupFilter = {
    organizationId: organizationObjectId,
    deletedAt: null,
  };
  if (Types.ObjectId.isValid(milestoneId) && String(milestoneId).length === 24) {
    lookupFilter._id = new Types.ObjectId(milestoneId);
  } else {
    lookupFilter.milestoneCode = String(milestoneId).trim().toUpperCase();
  }

  const existingMilestone =
    await Milestone.findOne(lookupFilter).lean();

  if (!existingMilestone) {
    const error = new Error(
      'Milestone not found.'
    );

    error.statusCode = 404;
    error.code = 'MILESTONE_NOT_FOUND';

    throw error;
  }

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  const executeUpdate = async (txSession = null) => {
    const updateData = {
      updatedBy: userObjectId,
    };

    if (name !== undefined || title !== undefined) {
      updateData.name = (name || title).trim();
    }
    if (milestoneCode !== undefined) {
      updateData.milestoneCode = milestoneCode ? String(milestoneCode).trim().toUpperCase() : existingMilestone.milestoneCode;
    }
    if (weight !== undefined && !isNaN(Number(weight))) {
      updateData.weight = Number(weight);
    }
    if (description !== undefined) updateData.description = String(description).trim();
    if (status !== undefined) updateData.status = String(status).trim();
    if (priority !== undefined) updateData.priority = String(priority).trim();
    if (type !== undefined) updateData.type = String(type).trim();
    if (module !== undefined) updateData.module = String(module).trim();
    if (progress !== undefined && !isNaN(Number(progress))) updateData.progress = Number(progress);

    if (startDate !== undefined || plannedStart !== undefined) {
      updateData.startDate = startDate || plannedStart ? new Date(startDate || plannedStart) : null;
    }
    if (dueDate !== undefined || plannedEnd !== undefined) {
      updateData.dueDate = dueDate || plannedEnd ? new Date(dueDate || plannedEnd) : null;
    }
    if (completedAt !== undefined || actualEnd !== undefined) {
      updateData.completedAt = completedAt || actualEnd ? new Date(completedAt || actualEnd) : null;
    }

    if (budget !== undefined && !isNaN(Number(budget))) updateData.budget = Number(budget);
    if (ownerId !== undefined) {
      updateData.ownerId = ownerId && Types.ObjectId.isValid(ownerId) ? new Types.ObjectId(ownerId) : null;
    }
    if (ownerName !== undefined) updateData.ownerName = String(ownerName).trim();
    if (businessObjective !== undefined) updateData.businessObjective = String(businessObjective).trim();
    if (acceptanceCriteria !== undefined) updateData.acceptanceCriteria = String(acceptanceCriteria).trim();
    if (businessRules !== undefined) updateData.businessRules = String(businessRules).trim();
    if (dependencies !== undefined) updateData.dependencies = String(dependencies).trim();
    if (requestedBy !== undefined) updateData.requestedBy = String(requestedBy).trim();
    if (notes !== undefined) updateData.notes = String(notes).trim();

    const opts = txSession ? { session: txSession } : {};
    await Milestone.updateOne(
      {
        _id: existingMilestone._id,
        organizationId: organizationObjectId,
        deletedAt: null,
      },
      {
        $set: updateData,
      },
      opts
    );
  };

  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    await executeUpdate(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      await executeUpdate(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession().catch(() => {});
  }

  return getMilestoneById({
    organizationId: organizationObjectId,
    milestoneId: existingMilestone._id,
  });
};


/**
 * ---------------------------------------------------------
 * Delete Milestone
 * ---------------------------------------------------------
 */

export const deleteMilestone = async ({
  organizationId,
  milestoneId,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  const lookupFilter = {
    organizationId: organizationObjectId,
    deletedAt: null,
  };
  if (Types.ObjectId.isValid(milestoneId) && String(milestoneId).length === 24) {
    lookupFilter._id = new Types.ObjectId(milestoneId);
  } else {
    lookupFilter.milestoneCode = String(milestoneId).trim().toUpperCase();
  }

  const milestone =
    await Milestone.findOne(lookupFilter).lean();

  if (!milestone) {
    const error = new Error(
      'Milestone not found.'
    );

    error.statusCode = 404;
    error.code = 'MILESTONE_NOT_FOUND';

    throw error;
  }

  const executeDelete = async (txSession = null) => {
    const opts = txSession ? { session: txSession } : {};
    await Milestone.updateOne(
      {
        _id: milestone._id,
        organizationId:
          organizationObjectId,
        deletedAt: null,
      },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: userObjectId,
          updatedBy: userObjectId,
        },
      },
      opts
    );
  };

  const session =
    await mongoose.startSession();

  try {
    session.startTransaction();
    await executeDelete(session);
    await session.commitTransaction();
  } catch (txErr) {
    await session.abortTransaction().catch(() => {});
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      await executeDelete(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  return {
    deleted: true,
    milestoneId:
      milestoneObjectId,
  };
};

/**
 * Task State Progress Weights (BRD Section 20)
 */
export const TASK_STATE_WEIGHTS = Object.freeze({
  BACKLOG: 0,
  TODO: 5,
  TO_DO: 5,
  IN_PROGRESS: 35,
  CODE_REVIEW: 55,
  QA: 70,
  UAT: 90,
  DONE: 100,
  COMPLETED: 100,
});

/**
 * Calculate milestone progress automatically from task status distributions.
 */
export const calculateMilestoneProgress = (tasks = []) => {
  if (!tasks.length) return 0;
  let totalScore = 0;
  for (const t of tasks) {
    const status = String(t.status || 'BACKLOG').toUpperCase();
    const weight = TASK_STATE_WEIGHTS[status] ?? 0;
    totalScore += weight;
  }
  return Math.round(totalScore / tasks.length);
};
