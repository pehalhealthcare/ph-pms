import mongoose from 'mongoose';

import { BRD } from '../models/brd.model.js';

import { Organization } from '../../organizations/models/organization.model.js';

import { Project } from '../../projects/models/project.model.js';

import { Employee } from '../../employees/models/employee.model.js';

const { Types } = mongoose;


/**
 * ---------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------
 */

const ensureObjectId = (
  value,
  fieldName
) => {
  if (
    !value ||
    !Types.ObjectId.isValid(value)
  ) {
    const error = new Error(
      `Invalid ${fieldName}.`
    );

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
  const organization =
    await Organization.findOne({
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
    error.code =
      'ORGANIZATION_NOT_FOUND';

    throw error;
  }

  return organization;
};


const ensureProjectExists = async ({
  organizationId,
  projectId,
  session = null,
}) => {
  const project =
    await Project.findOne({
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


const ensureOwnerExists = async ({
  organizationId,
  ownerId,
  session = null,
}) => {
  if (!ownerId) {
    return null;
  }

  const owner =
    await Employee.findOne({
      _id: ownerId,
      organizationId,
      deletedAt: null,
    })
      .session(session)
      .lean();

  if (!owner) {
    const error = new Error(
      'BRD owner not found in the selected organization.'
    );

    error.statusCode = 404;
    error.code =
      'BRD_OWNER_NOT_FOUND';

    throw error;
  }

  return owner;
};


/**
 * ---------------------------------------------------------
 * Populate
 * ---------------------------------------------------------
 */

const populateBrd = (query) => {
  return query
    .populate({
      path: 'projectId',
      select:
        'projectCode projectName clientId status',
      populate: {
        path: 'clientId',
        select: 'displayName legalName companyName clientCode',
      },
    })
    .populate({
      path: 'ownerId',
      select:
        'employeeCode displayName email status',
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
 * Duplicate Version Check
 * ---------------------------------------------------------
 */

const ensureUniqueVersion = async ({
  organizationId,
  projectId,
  version,
  excludeBrdId = null,
  session = null,
}) => {
  const filter = {
    organizationId,
    projectId,
    version: version.trim(),
    deletedAt: null,
  };

  if (excludeBrdId) {
    filter._id = {
      $ne: excludeBrdId,
    };
  }

  const existing =
    await BRD.findOne(filter)
      .session(session)
      .lean();

  if (existing) {
    const error = new Error(
      `BRD version "${version}" already exists for this project.`
    );

    error.statusCode = 409;
    error.code =
      'BRD_VERSION_ALREADY_EXISTS';

    throw error;
  }
};


/**
 * ---------------------------------------------------------
 * Get Next Sequential BRD Code
 * ---------------------------------------------------------
 */
export const getNextBrdCode = async ({ organizationId }) => {
  const organizationObjectId = ensureObjectId(
    organizationId,
    'organizationId'
  );
  await ensureOrganizationExists({ organizationId: organizationObjectId });

  const brds = await BRD.find({
    organizationId: organizationObjectId,
    deletedAt: null,
  })
    .select('brdCode')
    .lean();

  const totalCount = brds.length;
  const existingCodes = new Set(
    brds.map((b) => String(b.brdCode || '').trim().toUpperCase())
  );

  let seq = totalCount + 1;
  let code = `BRD-${String(seq).padStart(5, '0')}`;
  while (existingCodes.has(code)) {
    seq++;
    code = `BRD-${String(seq).padStart(5, '0')}`;
  }

  return {
    nextCode: code,
    totalBrds: totalCount,
    sequence: seq,
  };
};


/**
 * ---------------------------------------------------------
 * List
 * ---------------------------------------------------------
 */

export const listBrds = async ({
  organizationId,
  projectId,
  search,
  version,
  ownerId,
  approvalStatus,
  page = 1,
  limit = 20,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  await ensureOrganizationExists({
    organizationId:
      organizationObjectId,
  });

  const filter = {
    organizationId:
      organizationObjectId,

    deletedAt: null,
  };

  if (projectId) {
    filter.projectId =
      ensureObjectId(
        projectId,
        'projectId'
      );

    await ensureProjectExists({
      organizationId:
        organizationObjectId,

      projectId:
        filter.projectId,
    });
  }

  if (ownerId) {
    filter.ownerId =
      ensureObjectId(
        ownerId,
        'ownerId'
      );
  }

  if (version) {
    filter.version =
      version.trim();
  }

  if (approvalStatus) {
    filter.approvalStatus =
      approvalStatus.trim();
  }

  if (search) {
    filter.$or = [
      {
        title: {
          $regex:
            search.trim(),
          $options: 'i',
        },
      },
      {
        description: {
          $regex:
            search.trim(),
          $options: 'i',
        },
      },
    ];
  }

  const skip =
    (Number(page) - 1) *
    Number(limit);

  const sort = {
    [sortBy]:
      sortOrder === 'asc'
        ? 1
        : -1,
  };

  const [items, total] =
    await Promise.all([
      populateBrd(
        BRD.find(filter)
      )
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .lean(),

      BRD.countDocuments(filter),
    ]);

  return {
    items,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages:
        Math.ceil(
          total /
            Number(limit)
        ),
    },
  };
};


/**
 * ---------------------------------------------------------
 * Get By ID
 * ---------------------------------------------------------
 */

export const getBrdById = async ({
  organizationId,
  brdId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const brdObjectId =
    ensureObjectId(
      brdId,
      'brdId'
    );

  const brd =
    await populateBrd(
      BRD.findOne({
        _id: brdObjectId,

        organizationId:
          organizationObjectId,

        deletedAt: null,
      })
    ).lean();

  if (!brd) {
    const error = new Error(
      'BRD not found.'
    );

    error.statusCode = 404;
    error.code = 'BRD_NOT_FOUND';

    throw error;
  }

  return brd;
};


/**
 * ---------------------------------------------------------
 * Create
 * ---------------------------------------------------------
 */

export const createBrd = async ({
  organizationId,
  projectId,
  projectCode,
  projectName,
  clientName,
  brdCode,
  title,
  description,
  version = 'v1.0',
  approvalStatus,
  status,
  ownerId,
  brdType,
  priority,
  confidentiality,
  businessObjectives,
  requirementsSummary,
  scope,
  deliverables,
  stakeholders,
  attachments,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  await ensureOrganizationExists({
    organizationId:
      organizationObjectId,
  });

  let projectObjectId = null;
  if (projectId && Types.ObjectId.isValid(projectId)) {
    projectObjectId = new Types.ObjectId(projectId);
  } else if (projectCode) {
    const proj = await Project.findOne({
      organizationId: organizationObjectId,
      projectCode: String(projectCode).trim().toUpperCase(),
      deletedAt: null,
    }).lean();
    if (proj) {
      projectObjectId = proj._id;
    }
  }

  if (!projectObjectId) {
    const fallbackProj = await Project.findOne({
      organizationId: organizationObjectId,
      deletedAt: null,
    }).lean();
    if (fallbackProj) {
      projectObjectId = fallbackProj._id;
    } else {
      const error = new Error('A valid Project is required to create a BRD.');
      error.statusCode = 400;
      throw error;
    }
  }

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  const ownerObjectId =
    ownerId && Types.ObjectId.isValid(ownerId)
      ? new Types.ObjectId(ownerId)
      : null;

  if (ownerObjectId) {
    await ensureOwnerExists({
      organizationId:
        organizationObjectId,
      ownerId:
        ownerObjectId,
    });
  }

  let resolvedBrdCode = brdCode ? String(brdCode).trim().toUpperCase() : '';
  if (!resolvedBrdCode) {
    const nextInfo = await getNextBrdCode({ organizationId: organizationObjectId });
    resolvedBrdCode = nextInfo.nextCode;
  }

  let finalVersion = String(version || 'v1.0').trim();
  try {
    await ensureUniqueVersion({
      organizationId:
        organizationObjectId,
      projectId:
        projectObjectId,
      version: finalVersion,
    });
  } catch (err) {
    finalVersion = `v1.${Date.now().toString().slice(-3)}`;
  }

  const resolvedStatus = status || approvalStatus || 'Draft';

  const executeCreate = async (txSession = null) => {
    const opts = txSession ? { session: txSession } : {};
    const [brd] = await BRD.create(
      [
        {
          organizationId: organizationObjectId,
          projectId: projectObjectId,
          brdCode: resolvedBrdCode,
          title: title.trim(),
          description: description ?? null,
          brdType: brdType || 'Business',
          version: finalVersion,
          approvalStatus: resolvedStatus,
          priority: priority || 'High',
          confidentiality: confidentiality || 'Internal',
          businessObjectives: businessObjectives ?? null,
          requirementsSummary: requirementsSummary ?? null,
          scope: scope ?? { inScope: [], outOfScope: [] },
          deliverables: deliverables ?? [],
          stakeholders: stakeholders ?? [],
          attachments: attachments ?? [],
          ownerId: ownerObjectId,
          createdBy: userObjectId,
          updatedBy: userObjectId,
        },
      ],
      opts
    );
    return brd;
  };

  let brdDoc = null;
  try {
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      brdDoc = await executeCreate(session);
      await session.commitTransaction();
    } catch (txErr) {
      await session.abortTransaction().catch(() => {});
      if (
        txErr?.message?.includes('replica set member') ||
        txErr?.message?.includes('Transaction numbers')
      ) {
        brdDoc = await executeCreate(null);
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
      brdDoc = await executeCreate(null);
    } else {
      throw err;
    }
  }

  return getBrdById({
    organizationId:
      organizationObjectId,

    brdId:
      brdDoc._id,
  });
};


/**
 * ---------------------------------------------------------
 * Update
 * ---------------------------------------------------------
 */

export const updateBrd = async ({
  organizationId,
  brdId,
  title,
  description,
  version,
  approvalStatus,
  status,
  priority,
  confidentiality,
  businessObjectives,
  requirementsSummary,
  scope,
  deliverables,
  stakeholders,
  ownerId,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const brdObjectId =
    ensureObjectId(
      brdId,
      'brdId'
    );

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  const existingBrd =
    await BRD.findOne({
      _id: brdObjectId,

      organizationId:
        organizationObjectId,

      deletedAt: null,
    }).lean();

  if (!existingBrd) {
    const error = new Error(
      'BRD not found.'
    );

    error.statusCode = 404;
    error.code = 'BRD_NOT_FOUND';

    throw error;
  }

  const nextVersion =
    version !== undefined
      ? version.trim()
      : existingBrd.version;

  if (
    nextVersion !==
    existingBrd.version
  ) {
    await ensureUniqueVersion({
      organizationId:
        organizationObjectId,

      projectId:
        existingBrd.projectId,

      version:
        nextVersion,

      excludeBrdId:
        brdObjectId,
    });
  }

  const nextOwnerId =
    ownerId !== undefined
      ? ownerId
        ? ensureObjectId(
            ownerId,
            'ownerId'
          )
        : null
      : existingBrd.ownerId;

  await ensureOwnerExists({
    organizationId:
      organizationObjectId,

    ownerId:
      nextOwnerId,
  });

  const updateData = {
    updatedBy:
      userObjectId,
  };

  if (title !== undefined) {
    updateData.title =
      title.trim();
  }

  if (description !== undefined) {
    updateData.description =
      description;
  }

  if (version !== undefined) {
    updateData.version =
      version.trim();
  }

  const resolvedApprovalStatus =
    approvalStatus !== undefined
      ? approvalStatus
      : status !== undefined
      ? (String(status).toUpperCase() === 'APPROVED' ? 'Approved' : String(status).toUpperCase() === 'REJECTED' ? 'Rejected' : status)
      : undefined;

  if (resolvedApprovalStatus !== undefined) {
    updateData.approvalStatus = resolvedApprovalStatus;
  }

  if (priority !== undefined) {
    updateData.priority = priority;
  }

  if (confidentiality !== undefined) {
    updateData.confidentiality = confidentiality;
  }

  if (businessObjectives !== undefined) {
    updateData.businessObjectives = businessObjectives;
  }

  if (requirementsSummary !== undefined) {
    updateData.requirementsSummary = requirementsSummary;
  }

  if (scope !== undefined) {
    updateData.scope = scope;
  }

  if (deliverables !== undefined) {
    updateData.deliverables = deliverables;
  }

  if (stakeholders !== undefined) {
    updateData.stakeholders = stakeholders;
  }

  if (ownerId !== undefined) {
    updateData.ownerId =
      nextOwnerId;
  }

  const updated =
    await BRD.findOneAndUpdate(
      {
        _id: brdObjectId,

        organizationId:
          organizationObjectId,

        deletedAt: null,
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updated) {
    const error = new Error(
      'BRD could not be updated.'
    );

    error.statusCode = 409;
    error.code =
      'BRD_UPDATE_FAILED';

    throw error;
  }

  return getBrdById({
    organizationId:
      organizationObjectId,

    brdId:
      brdObjectId,
  });
};


/**
 * ---------------------------------------------------------
 * Delete
 * ---------------------------------------------------------
 */

export const deleteBrd = async ({
  organizationId,
  brdId,
  userId,
}) => {
  const organizationObjectId =
    ensureObjectId(
      organizationId,
      'organizationId'
    );

  const brdObjectId =
    ensureObjectId(
      brdId,
      'brdId'
    );

  const userObjectId =
    ensureObjectId(
      userId,
      'userId'
    );

  const brd =
    await BRD.findOne({
      _id: brdObjectId,

      organizationId:
        organizationObjectId,

      deletedAt: null,
    });

  if (!brd) {
    const error = new Error(
      'BRD not found.'
    );

    error.statusCode = 404;
    error.code = 'BRD_NOT_FOUND';

    throw error;
  }

  await brd.softDelete({
    deletedBy:
      userObjectId,
  });

  return {
    deleted: true,
    brdId:
      brdObjectId,
  };
};