import { Router } from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { requireOrganization } from '../../../middleware/organization.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  projectIdSchema,
  projectListSchema,
  createProjectSchema,
  updateProjectSchema,
  projectStatusUpdateSchema,
  projectHealthUpdateSchema,
  projectPriorityUpdateSchema,
} from '../validators/project.validator.js';

import {
  getProjects,
  getProject,
  getNextCode,
  create,
  update,
  updateStatus,
  updateHealth,
  updatePriority,
  remove,
} from '../controllers/project.controller.js';

import {
  getProjectStatusHistoryList,
} from '../../project-status-history/controllers/project-status-history.controller.js';

import {
  projectStatusHistoryByProjectParamsSchema,
  projectStatusHistoryByProjectQuerySchema,
} from '../../project-status-history/validators/project-status-history.validator.js';

const router = Router();

/**
 * Authentication
 */
router.use(auth);

/**
 * Organization context required
 *
 * Projects are organization-scoped.
 */
router.use(requireOrganization);

/**
 * GET /api/v1/projects
 */
router.get(
  '/',
  validate(projectListSchema, 'query'),
  getProjects
);

/**
 * GET /api/v1/projects/next-code
 */
router.get(
  '/next-code',
  getNextCode
);

/**
 * POST /api/v1/projects
 */
router.post(
  '/',
  validate(createProjectSchema, 'body'),
  create
);

/**
 * GET /api/v1/projects/:projectId/status-history
 */
router.get(
  '/:projectId/status-history',

  validate(
    projectStatusHistoryByProjectParamsSchema,
    'params'
  ),

  validate(
    projectStatusHistoryByProjectQuerySchema,
    'query'
  ),

  getProjectStatusHistoryList
);

/**
 * GET /api/v1/projects/:id
 */
router.get(
  '/:id',
  validate(projectIdSchema, 'params'),
  getProject
);

/**
 * PATCH /api/v1/projects/:id
 */
router.patch(
  '/:id',

  validate(projectIdSchema, 'params'),

  validate(
    updateProjectSchema,
    'body'
  ),

  update
);

/**
 * PATCH /api/v1/projects/:id/status
 */
router.patch(
  '/:id/status',

  validate(projectIdSchema, 'params'),

  validate(
    projectStatusUpdateSchema,
    'body'
  ),

  updateStatus
);

/**
 * PATCH /api/v1/projects/:id/health
 */
router.patch(
  '/:id/health',

  validate(projectIdSchema, 'params'),

  validate(
    projectHealthUpdateSchema,
    'body'
  ),

  updateHealth
);

/**
 * PATCH /api/v1/projects/:id/priority
 */
router.patch(
  '/:id/priority',

  validate(projectIdSchema, 'params'),

  validate(
    projectPriorityUpdateSchema,
    'body'
  ),

  updatePriority
);

/**
 * DELETE /api/v1/projects/:id
 */
router.delete(
  '/:id',

  validate(projectIdSchema, 'params'),

  remove
);

export default router;