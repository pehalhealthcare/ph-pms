import {
  listProjects,
  getProjectById,
  getNextProjectCode,
  createProject,
  updateProject,
  updateProjectStatus,
  updateProjectHealth,
  updateProjectPriority,
  deleteProject,
} from '../services/project.service.js';

/**
 * Get organization context from authenticated user.
 *
 * IMPORTANT:
 * Never trust organizationId from:
 * - query
 * - body
 * - params
 *
 * It must come from authenticated JWT context.
 */
const getOrganizationId = (req) => {
  const organizationId = req.user?.organizationId;

  if (!organizationId) {
    const error = new Error(
      'Organization setup is required before accessing projects.'
    );

    error.statusCode = 403;
    error.code = 'ORGANIZATION_SETUP_REQUIRED';

    throw error;
  }

  return organizationId;
};

/**
 * ---------------------------------------------------------
 * GET PROJECTS
 * GET /api/v1/projects
 * ---------------------------------------------------------
 */
export const getProjects = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);

    const result = await listProjects({
      ...req.query,
      organizationId,
    });

    return res.status(200).json({
      success: true,
      message: 'Projects fetched successfully.',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * GET NEXT SEQUENTIAL PROJECT CODE
 * GET /api/v1/projects/next-code
 * ---------------------------------------------------------
 */
export const getNextCode = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const result = await getNextProjectCode({ organizationId });

    return res.status(200).json({
      success: true,
      message: 'Next project code generated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * GET PROJECT BY ID
 * GET /api/v1/projects/:id
 * ---------------------------------------------------------
 */
export const getProject = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const project = await getProjectById({
      organizationId,
      projectId: id,
    });

    return res.status(200).json({
      success: true,
      message: 'Project fetched successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * CREATE PROJECT
 * POST /api/v1/projects
 * ---------------------------------------------------------
 */
export const create = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);

    const project = await createProject({
      organizationId,
      data: req.body,
      createdBy: req.user?.id || null,
    });

    return res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * UPDATE PROJECT
 * PATCH /api/v1/projects/:id
 * ---------------------------------------------------------
 */
export const update = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const project = await updateProject({
      organizationId,
      projectId: id,
      data: req.body,
      updatedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * UPDATE PROJECT STATUS
 * PATCH /api/v1/projects/:id/status
 * ---------------------------------------------------------
 */
export const updateStatus = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const project = await updateProjectStatus({
      organizationId,
      projectId: id,
      status: req.body.status,
      reason: req.body.reason || null,
      updatedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Project status updated successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * UPDATE PROJECT HEALTH
 * PATCH /api/v1/projects/:id/health
 * ---------------------------------------------------------
 */
export const updateHealth = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const project = await updateProjectHealth({
      organizationId,
      projectId: id,
      projectHealth: req.body.projectHealth,
      updatedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Project health updated successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * UPDATE PROJECT PRIORITY
 * PATCH /api/v1/projects/:id/priority
 * ---------------------------------------------------------
 */
export const updatePriority = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const project = await updateProjectPriority({
      organizationId,
      projectId: id,
      priority: req.body.priority,
      updatedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Project priority updated successfully.',
      data: project,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * ---------------------------------------------------------
 * DELETE PROJECT
 * DELETE /api/v1/projects/:id
 * ---------------------------------------------------------
 */
export const remove = async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);
    const { id } = req.params;

    const result = await deleteProject({
      organizationId,
      projectId: id,
      deletedBy: req.user?.id || null,
    });

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully.',
      data: {
        id: result.id,
      },
    });
  } catch (error) {
    next(error);
  }
};