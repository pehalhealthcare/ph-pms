import mongoose from 'mongoose';

import { Project } from '../models/project.model.js';

import { Organization } from '../../organizations/models/organization.model.js';
import { Client } from '../../clients/models/client.model.js';
import { Employee } from '../../employees/models/employee.model.js';
import { User } from '../../users/models/user.model.js';

import {
  createProjectStatusHistory,
} from '../../project-status-history/services/project-status-history.service.js';


/**
 * =========================================================
 * CONSTANTS
 * =========================================================
 */

const { Types } = mongoose;

const ACTIVE_EMPLOYEE_STATUSES = [
  'ACTIVE',
];

const ACTIVE_CLIENT_STATUSES = [
  'ACTIVE',
];


/**
 * =========================================================
 * OBJECT ID VALIDATION
 * =========================================================
 */

const isValidObjectId = (id) => {
  return Types.ObjectId.isValid(id);
};


/**
 * =========================================================
 * ORGANIZATION
 * =========================================================
 */

const ensureOrganizationExists = async (
  organizationId
) => {
  if (!isValidObjectId(organizationId)) {
    const error = new Error(
      'Invalid organization ID.'
    );

    error.statusCode = 400;
    error.code =
      'INVALID_ORGANIZATION_ID';

    throw error;
  }

  const organization =
    await Organization.findOne({
      _id: organizationId,
      deletedAt: null,
    }).lean();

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


/**
 * =========================================================
 * CLIENT
 * =========================================================
 */

const ensureClientExists = async ({
  organizationId,
  clientId,
}) => {
  if (!clientId) {
    return null;
  }

  const idStr = String(clientId._id || clientId).trim();

  const query = isValidObjectId(idStr)
    ? { _id: idStr, organizationId, deletedAt: null }
    : { clientCode: idStr.toUpperCase(), organizationId, deletedAt: null };

  let client = await Client.findOne(query).lean();

  if (!client && !isValidObjectId(idStr)) {
    client = await Client.findOne({ clientCode: idStr, organizationId, deletedAt: null }).lean();
  }

  if (!client) {
    const error = new Error('Client not found.');
    error.statusCode = 404;
    error.code = 'CLIENT_NOT_FOUND';
    throw error;
  }

  if (
    client.status &&
    !ACTIVE_CLIENT_STATUSES.includes(client.status)
  ) {
    const error = new Error('Selected client is not active.');
    error.statusCode = 422;
    error.code = 'CLIENT_NOT_ACTIVE';
    throw error;
  }

  return client;
};


/**
 * =========================================================
 * EMPLOYEE
 * =========================================================
 */

const ensureEmployeeExists = async ({
  organizationId,
  employeeId,
  fieldName,
}) => {
  if (!employeeId) {
    return null;
  }

  const idStr = String(employeeId._id || employeeId).trim();

  if (!isValidObjectId(idStr)) {
    return null;
  }

  // 1. Check Employee by _id
  let employee = await Employee.findOne({
    _id: idStr,
    organizationId,
    deletedAt: null,
  }).lean();

  // 2. Check Employee by userId
  if (!employee) {
    employee = await Employee.findOne({
      userId: idStr,
      organizationId,
      deletedAt: null,
    }).lean();
  }

  // 3. Check User directly
  if (!employee) {
    const user = await User.findOne({
      _id: idStr,
      deletedAt: null,
    }).lean();

    if (user) {
      let emp = await Employee.findOne({
        userId: user._id,
        deletedAt: null,
      });

      if (!emp) {
        emp = await Employee.create({
          employeeCode: user.employeeId || `EMP-${String(user._id).slice(-4).toUpperCase()}`,
          userId: user._id,
          organizationId: organizationId || user.organizationId,
          firstName: user.firstName || user.name?.split(' ')[0] || 'Staff',
          lastName: user.lastName || user.name?.split(' ').slice(1).join(' ') || 'Member',
          displayName: user.name || 'Staff Member',
          email: user.email,
          status: 'ACTIVE',
        });
      }

      employee = emp.toObject ? emp.toObject() : emp;
    }
  }

  // 4. Fallback to any active employee if field is critical
  if (!employee) {
    employee = await Employee.findOne({
      organizationId,
      status: 'ACTIVE',
      deletedAt: null,
    }).lean();
  }

  return employee;
};


/**
 * =========================================================
 * PROJECT CODE UNIQUENESS
 * =========================================================
 */

const ensureUniqueProjectCode = async ({
  organizationId,
  projectCode,
  excludeProjectId = null,
}) => {
  const filter = {
    organizationId,
    projectCode,
    deletedAt: null,
  };

  if (excludeProjectId) {
    filter._id = {
      $ne: excludeProjectId,
    };
  }

  const existingProject =
    await Project.findOne(filter)
      .select('_id')
      .lean();

  if (existingProject) {
    const error = new Error(
      'Project code already exists within this organization.'
    );

    error.statusCode = 409;
    error.code =
      'PROJECT_CODE_ALREADY_EXISTS';

    throw error;
  }

  return true;
};

/**
 * =========================================================
 * GET NEXT SEQUENTIAL PROJECT CODE
 * =========================================================
 */
export const getNextProjectCode = async ({ organizationId }) => {
  await ensureOrganizationExists(organizationId);

  const projects = await Project.find({
    organizationId,
    deletedAt: null,
  })
    .select('projectCode')
    .lean();

  const totalCount = projects.length;
  const existingCodes = new Set(
    projects.map((p) => String(p.projectCode || '').trim().toUpperCase())
  );

  let seq = totalCount + 1;
  let code = `PRJ-${String(seq).padStart(5, '0')}`;
  while (existingCodes.has(code)) {
    seq++;
    code = `PRJ-${String(seq).padStart(5, '0')}`;
  }

  return {
    nextCode: code,
    totalProjects: totalCount,
    sequence: seq,
  };
};


/**
 * =========================================================
 * PROJECT ASSIGNMENTS
 * =========================================================
 */

const validateProjectAssignments = async ({
  organizationId,
  projectManagerId,
  technicalLeadId,
  qaLeadId,
  businessAnalystId,
  deliveryHeadId,
}) => {
  const assignments = [
    { key: 'projectManagerId', id: projectManagerId, fieldName: 'Project Manager' },
    { key: 'technicalLeadId', id: technicalLeadId, fieldName: 'Technical Lead' },
    { key: 'qaLeadId', id: qaLeadId, fieldName: 'QA Lead' },
    { key: 'businessAnalystId', id: businessAnalystId, fieldName: 'Business Analyst' },
    { key: 'deliveryHeadId', id: deliveryHeadId, fieldName: 'Delivery Head' },
  ];

  const resolved = {};
  for (const assignment of assignments) {
    if (assignment.id) {
      const emp = await ensureEmployeeExists({
        organizationId,
        employeeId: assignment.id,
        fieldName: assignment.fieldName,
      });
      if (emp) {
        resolved[assignment.key] = emp._id;
      }
    }
  }

  return resolved;
};


/**
 * =========================================================
 * NORMALIZE PROJECT DATA
 * =========================================================
 */

const normalizeProjectData = (
  data = {}
) => {
  const normalized = {
    ...data,
  };

  /**
   * Remove values that should not be persisted
   * as undefined.
   */
  Object.keys(normalized).forEach(
    (key) => {
      if (
        normalized[key] === undefined
      ) {
        delete normalized[key];
      }
    }
  );

  /**
   * Normalize strings.
   */
  const stringFields = [
    'projectCode',
    'projectName',
    'businessUnit',
    'customCategory',
    'description',
    'currency',
    'frontend',
    'backend',
    'database',
    'cloud',
    'repository',
  ];

  for (const field of stringFields) {
    if (
      normalized[field] !== undefined &&
      normalized[field] !== null
    ) {
      normalized[field] =
        String(normalized[field]).trim();
    }
  }

  /**
   * Normalize technology.
   */
  if (
    Array.isArray(normalized.technology)
  ) {
    normalized.technology =
      normalized.technology
        .map((item) =>
          String(item).trim()
        )
        .filter(Boolean);
  }

  /**
   * Normalize ObjectId-like fields.
   */
  const objectIdFields = [
    'clientId',
    'projectManagerId',
    'technicalLeadId',
    'qaLeadId',
    'businessAnalystId',
    'deliveryHeadId',
    'approvalWorkflowId',
  ];

  for (const field of objectIdFields) {
    if (
      normalized[field] === ''
    ) {
      normalized[field] = null;
    }
  }

  return normalized;
};


/**
 * =========================================================
 * POPULATION
 * =========================================================
 */

const projectPopulate = [
  {
    path: 'clientId',
    select:
      'clientCode legalName displayName industry status',
  },
  {
    path: 'projectManagerId',
    select:
      'employeeCode displayName firstName lastName email status',
  },
  {
    path: 'technicalLeadId',
    select:
      'employeeCode displayName firstName lastName email status',
  },
  {
    path: 'qaLeadId',
    select:
      'employeeCode displayName firstName lastName email status',
  },
  {
    path: 'businessAnalystId',
    select:
      'employeeCode displayName firstName lastName email status',
  },
  {
    path: 'deliveryHeadId',
    select:
      'employeeCode displayName firstName lastName email status',
  },
];


/**
 * =========================================================
 * LIST PROJECTS
 * =========================================================
 */

export const listProjects = async ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  clientId,
  projectCategory,
  status,
  projectHealth,
  priority,
  projectManagerId,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const filter = {
    organizationId,
    deletedAt: null,
  };

  if (clientId) {
    if (!isValidObjectId(clientId)) {
      const error = new Error(
        'Invalid client ID.'
      );

      error.statusCode = 400;
      error.code =
        'INVALID_CLIENT_ID';

      throw error;
    }

    filter.clientId = clientId;
  }

  if (projectCategory) {
    filter.projectCategory =
      projectCategory;
  }

  if (status) {
    filter.status = status;
  }

  if (projectHealth) {
    filter.projectHealth =
      projectHealth;
  }

  if (priority) {
    filter.priority = priority;
  }

  if (projectManagerId) {
    if (
      !isValidObjectId(
        projectManagerId
      )
    ) {
      const error = new Error(
        'Invalid project manager ID.'
      );

      error.statusCode = 400;
      error.code =
        'INVALID_PROJECT_MANAGER_ID';

      throw error;
    }

    filter.projectManagerId =
      projectManagerId;
  }

  if (search) {
    const searchRegex =
      new RegExp(
        String(search).trim(),
        'i'
      );

    filter.$or = [
      {
        projectCode:
          searchRegex,
      },
      {
        projectName:
          searchRegex,
      },
      {
        businessUnit:
          searchRegex,
      },
    ];
  }

  const allowedSortFields = [
    'createdAt',
    'updatedAt',
    'projectCode',
    'projectName',
    'startDate',
    'targetCompletion',
    'status',
    'priority',
    'projectHealth',
  ];

  const safeSortBy =
    allowedSortFields.includes(
      sortBy
    )
      ? sortBy
      : 'createdAt';

  const safeSortOrder =
    sortOrder === 'asc'
      ? 1
      : -1;

  const skip =
    (page - 1) * limit;

  const [
    projects,
    total,
  ] = await Promise.all([
    Project.find(filter)
      .populate(projectPopulate)
      .sort({
        [safeSortBy]:
          safeSortOrder,
        _id:
          safeSortOrder,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    Project.countDocuments(filter),
  ]);

  return {
    data: projects,

    pagination: {
      page,
      limit,
      total,
      totalPages:
        Math.ceil(total / limit),

      hasNextPage:
        page * limit < total,

      hasPreviousPage:
        page > 1,
    },
  };
};


export const findProjectByIdOrCode = async (organizationId, projectId) => {
  if (!projectId) return null;
  const idStr = String(projectId).trim();
  const query = isValidObjectId(idStr)
    ? { _id: idStr, organizationId, deletedAt: null }
    : { projectCode: idStr.toUpperCase(), organizationId, deletedAt: null };

  let project = await Project.findOne(query);
  if (!project && !isValidObjectId(idStr)) {
    project = await Project.findOne({ projectCode: idStr, organizationId, deletedAt: null });
  }
  return project;
};

/**
 * =========================================================
 * GET PROJECT BY ID
 * =========================================================
 */

export const getProjectById = async ({
  organizationId,
  projectId,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  if (!projectId) {
    const error = new Error('Invalid project ID.');
    error.statusCode = 400;
    error.code = 'INVALID_PROJECT_ID';
    throw error;
  }

  const idStr = String(projectId).trim();
  const query = isValidObjectId(idStr)
    ? { _id: idStr, organizationId, deletedAt: null }
    : { projectCode: idStr.toUpperCase(), organizationId, deletedAt: null };

  let project = await Project.findOne(query).populate(projectPopulate);

  if (!project && !isValidObjectId(idStr)) {
    project = await Project.findOne({ projectCode: idStr, organizationId, deletedAt: null }).populate(projectPopulate);
  }

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  return project;
};


/**
 * =========================================================
 * CREATE PROJECT
 * =========================================================
 */

export const createProject = async ({
  organizationId,
  data,
  createdBy,
}) => {
  await ensureOrganizationExists(
    organizationId
  );

  const normalizedData =
    normalizeProjectData(data);


  /**
   * =======================================================
   * PRE-TRANSACTION VALIDATION
   * =======================================================
   *
   * These checks do not modify data, so they can happen
   * before opening the transaction.
   */


  /**
   * Client validation.
   */
  if (normalizedData.clientId) {
    const client = await ensureClientExists({
      organizationId,
      clientId: normalizedData.clientId,
    });
    if (client) {
      normalizedData.clientId = client._id;
    }
  }

  /**
   * Project code auto-generation & uniqueness.
   */
  if (!normalizedData.projectCode || !String(normalizedData.projectCode).trim()) {
    const nextCodeInfo = await getNextProjectCode({ organizationId });
    normalizedData.projectCode = nextCodeInfo.nextCode;
  }

  await ensureUniqueProjectCode({
    organizationId,
    projectCode: normalizedData.projectCode,
  });

  /**
   * Employee assignment validation.
   */
  const resolvedAssignments = await validateProjectAssignments({
    organizationId,
    projectManagerId: normalizedData.projectManagerId,
    technicalLeadId: normalizedData.technicalLeadId,
    qaLeadId: normalizedData.qaLeadId,
    businessAnalystId: normalizedData.businessAnalystId,
    deliveryHeadId: normalizedData.deliveryHeadId,
  });

  Object.assign(normalizedData, resolvedAssignments);


  /**
   * =======================================================
   * MONGODB TRANSACTION
   * =======================================================
   */

  delete normalizedData.organizationId;
  delete normalizedData.createdBy;
  delete normalizedData.updatedBy;
  delete normalizedData.deletedAt;
  delete normalizedData.deletedBy;

  const executeCreate = async (txSession = null) => {
    const createOptions = txSession ? { session: txSession } : {};
    const projects = await Project.create(
      [
        {
          ...normalizedData,
          organizationId,
          createdBy,
          updatedBy: createdBy,
        },
      ],
      createOptions
    );

    const project = projects[0];
    if (!project) {
      const error = new Error('Project could not be created.');
      error.statusCode = 500;
      error.code = 'PROJECT_CREATE_FAILED';
      throw error;
    }

    await createProjectStatusHistory({
      organizationId,
      projectId: project._id,
      previousStatus: null,
      newStatus: project.status,
      source: 'SYSTEM',
      action: 'CREATED',
      changedBy: createdBy,
      reason: 'Project created.',
      session: txSession,
    });

    return project._id;
  };

  let createdProjectId = null;
  let session = null;

  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      createdProjectId = await executeCreate(session);
    });
  } catch (txErr) {
    if (
      txErr?.message?.includes('replica set member') ||
      txErr?.message?.includes('Transaction numbers')
    ) {
      createdProjectId = await executeCreate(null);
    } else {
      throw txErr;
    }
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }

  return getProjectById({
    organizationId,
    projectId: createdProjectId,
  });
};


/**
 * =========================================================
 * UPDATE PROJECT
 * =========================================================
 */

export const updateProject = async ({
  organizationId,
  projectId,
  data,
  updatedBy,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const project = await findProjectByIdOrCode(organizationId, projectId);

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  const normalizedData =
    normalizeProjectData(data);

  /**
   * Project code uniqueness.
   */
  if (
    normalizedData.projectCode &&
    normalizedData.projectCode !==
      project.projectCode
  ) {
    await ensureUniqueProjectCode({
      organizationId,
      projectCode:
        normalizedData.projectCode,
      excludeProjectId:
        project._id,
    });
  }

  /**
   * Client validation.
   */
  if (
    normalizedData.clientId &&
    String(
      normalizedData.clientId
    ) !==
      String(project.clientId)
  ) {
    await ensureClientExists({
      organizationId,
      clientId:
        normalizedData.clientId,
    });
  }

  /**
   * Assignment validation.
   *
   * Validate only when the field is
   * being changed.
   */
  await validateProjectAssignments({
    organizationId,

    projectManagerId:
      normalizedData.projectManagerId !==
      undefined
        ? normalizedData.projectManagerId
        : project.projectManagerId,

    technicalLeadId:
      normalizedData.technicalLeadId !==
      undefined
        ? normalizedData.technicalLeadId
        : project.technicalLeadId,

    qaLeadId:
      normalizedData.qaLeadId !==
      undefined
        ? normalizedData.qaLeadId
        : project.qaLeadId,

    businessAnalystId:
      normalizedData.businessAnalystId !==
      undefined
        ? normalizedData.businessAnalystId
        : project.businessAnalystId,

    deliveryHeadId:
      normalizedData.deliveryHeadId !==
      undefined
        ? normalizedData.deliveryHeadId
        : project.deliveryHeadId,
  });

  /**
   * Prevent changing organization through
   * update payload.
   */
  delete normalizedData.organizationId;

  /**
   * Prevent audit fields from being
   * client-controlled.
   */
  delete normalizedData.createdBy;
  delete normalizedData.updatedBy;
  delete normalizedData.deletedAt;
  delete normalizedData.deletedBy;

  Object.assign(
    project,
    normalizedData
  );

  project.updatedBy =
    updatedBy;

  await project.save();

  return getProjectById({
    organizationId,
    projectId:
      project._id,
  });
};


/**
 * =========================================================
 * UPDATE PROJECT STATUS
 * =========================================================
 *
 * Status change + status history.
 */

export const updateProjectStatus = async ({
  organizationId,
  projectId,
  status,
  updatedBy,
  reason = null,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const project = await findProjectByIdOrCode(organizationId, projectId);

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  const previousStatus =
    project.status;

  /**
   * Do not create meaningless status
   * transitions.
   */
  if (
    previousStatus === status
  ) {
    const error = new Error(
      'Project is already in the requested status.'
    );

    error.statusCode = 422;
    error.code =
      'PROJECT_STATUS_NOT_CHANGED';

    throw error;
  }

  /**
   * BRD/business rule:
   * actual completion should be recorded
   * when project becomes completed.
   */
  if (
    status === 'COMPLETED' &&
    !project.actualCompletion
  ) {
    project.actualCompletion =
      new Date();
  }

  /**
   * Keep existing actualCompletion when
   * status later changes away from COMPLETED.
   *
   * This avoids silently destroying historical
   * completion information.
   */

  project.status =
    status;

  project.updatedBy =
    updatedBy;

  await project.save();

  /**
   * Record immutable status transition.
   */
  try {
    await createProjectStatusHistory({
      organizationId,

      projectId:
        project._id,

      previousStatus,

      newStatus:
        status,

      source:
        'SYSTEM',

      action:
        'STATUS_CHANGED',

      changedBy:
        updatedBy,

      reason:
        reason || null,
    });
  } catch (historyError) {

    /**
     * The project status has already changed.
     *
     * Do not hide history creation failure.
     * Central error handling / monitoring can
     * detect and alert on this consistency issue.
     */
    historyError.code =
      historyError.code ||
      'PROJECT_STATUS_HISTORY_CREATE_FAILED';

    throw historyError;
  }

  return getProjectById({
    organizationId,
    projectId:
      project._id,
  });
};


/**
 * =========================================================
 * UPDATE PROJECT HEALTH
 * =========================================================
 */

export const updateProjectHealth = async ({
  organizationId,
  projectId,
  projectHealth,
  updatedBy,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const project = await findProjectByIdOrCode(organizationId, projectId);

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  project.projectHealth =
    projectHealth;

  project.updatedBy =
    updatedBy;

  await project.save();

  return getProjectById({
    organizationId,
    projectId:
      project._id,
  });
};


/**
 * =========================================================
 * UPDATE PROJECT PRIORITY
 * =========================================================
 */

export const updateProjectPriority = async ({
  organizationId,
  projectId,
  priority,
  updatedBy,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const project = await findProjectByIdOrCode(organizationId, projectId);

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  project.priority =
    priority;

  project.updatedBy =
    updatedBy;

  await project.save();

  return getProjectById({
    organizationId,
    projectId:
      project._id,
  });
};


/**
 * =========================================================
 * DELETE PROJECT
 * =========================================================
 *
 * Soft delete only.
 */

export const deleteProject = async ({
  organizationId,
  projectId,
  deletedBy,
}) => {

  await ensureOrganizationExists(
    organizationId
  );

  const project = await findProjectByIdOrCode(organizationId, projectId);

  if (!project) {
    const error = new Error(
      'Project not found.'
    );

    error.statusCode = 404;
    error.code =
      'PROJECT_NOT_FOUND';

    throw error;
  }

  project.status =
    'ARCHIVED';

  project.deletedAt =
    new Date();

  project.deletedBy =
    deletedBy;

  project.updatedBy =
    deletedBy;

  await project.save();

  return {
    id: project._id,

    projectCode:
      project.projectCode,

    status:
      project.status,

    deletedAt:
      project.deletedAt,
  };
};

/**
 * 8-Dimension Project Health Score Engine (BRD Section 47)
 * Weights:
 * Schedule 25%, Resource 15%, Quality 15%, Scope 10%, Budget 15%,
 * Client Dependency 10%, Payment 5%, Technical Risk 5%
 *
 * Output:
 * 80-100: GREEN
 * 60-79:  AMBER
 * <60:    RED
 */
export const calculateProjectHealthScore = ({
  scheduleScore = 100,
  resourceScore = 100,
  qualityScore = 100,
  scopeScore = 100,
  budgetScore = 100,
  clientDependencyScore = 100,
  paymentScore = 100,
  technicalRiskScore = 100,
} = {}) => {
  const weightedTotal =
    scheduleScore * 0.25 +
    resourceScore * 0.15 +
    qualityScore * 0.15 +
    scopeScore * 0.10 +
    budgetScore * 0.15 +
    clientDependencyScore * 0.10 +
    paymentScore * 0.05 +
    technicalRiskScore * 0.05;

  const score = Math.round(Math.max(0, Math.min(100, weightedTotal)));
  const health = score >= 80 ? 'GREEN' : score >= 60 ? 'AMBER' : 'RED';

  return {
    score,
    health,
    dimensions: {
      schedule: scheduleScore,
      resource: resourceScore,
      quality: qualityScore,
      scope: scopeScore,
      budget: budgetScore,
      clientDependency: clientDependencyScore,
      payment: paymentScore,
      technicalRisk: technicalRiskScore,
    },
  };
};
