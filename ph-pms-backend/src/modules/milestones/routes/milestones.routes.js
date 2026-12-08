import { Router } from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import {
  getMilestones,
  getMilestone,
  getNextCode,
  create,
  update,
  remove,
} from '../controllers/milestone.controller.js';

import {
  milestoneIdSchema,
  milestoneListSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
} from '../validators/milestone.validator.js';

import { validate } from '../../../middleware/validation.middleware.js';

const router = Router();

/**
 * All milestone routes require authentication.
 */
router.use(auth);


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones
 * ---------------------------------------------------------
 *
 * List milestones for a project.
 */
router.get(
  '/',
  validate(
    milestoneListSchema,
    'query'
  ),
  getMilestones
);


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones/next-code
 * ---------------------------------------------------------
 */
router.get(
  '/next-code',
  getNextCode
);


/**
 * ---------------------------------------------------------
 * GET /api/v1/milestones/:id
 * ---------------------------------------------------------
 *
 * Get a single milestone.
 *
 * organizationId is currently supplied
 * through query parameters.
 */
router.get(
  '/:id',
  validate(
    milestoneIdSchema,
    'params'
  ),
  validate(
    milestoneListSchema
      .pick({
        organizationId: true,
        projectId: true,
      }),
    'query'
  ),
  getMilestone
);


/**
 * ---------------------------------------------------------
 * POST /api/v1/milestones
 * ---------------------------------------------------------
 *
 * Create milestone.
 */
router.post(
  '/',
  validate(
    createMilestoneSchema,
    'body'
  ),
  create
);


/**
 * ---------------------------------------------------------
 * PATCH /api/v1/milestones/:id
 * ---------------------------------------------------------
 *
 * Update milestone name / weight.
 */
router.patch(
  '/:id',
  validate(
    milestoneIdSchema,
    'params'
  ),
  validate(
    updateMilestoneSchema,
    'body'
  ),
  update
);


/**
 * ---------------------------------------------------------
 * DELETE /api/v1/milestones/:id
 * ---------------------------------------------------------
 *
 * Soft delete milestone.
 */
router.delete(
  '/:id',
  validate(
    milestoneIdSchema,
    'params'
  ),
  remove
);


export default router;