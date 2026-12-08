import { Router } from 'express';

import { authenticate } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getSkillsController,
  getSkillController,
  createSkillController,
  updateSkillController,
  updateSkillStatusController,
  deleteSkillController,
} from '../controllers/skill.controller.js';

import {
  skillIdSchema,
  skillListSchema,
  createSkillSchema,
  updateSkillSchema,
  skillStatusSchema,
} from '../validators/skill.validator.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v1/skills
 */
router.get(
  '/',
  validate(
    skillListSchema,
    'query'
  ),
  getSkillsController
);

/**
 * POST /api/v1/skills
 */
router.post(
  '/',
  validate(
    createSkillSchema,
    'body'
  ),
  createSkillController
);

/**
 * GET /api/v1/skills/:id
 */
router.get(
  '/:id',
  validate(
    skillIdSchema,
    'params'
  ),
  getSkillController
);

/**
 * PATCH /api/v1/skills/:id/status
 */
router.patch(
  '/:id/status',
  validate(
    skillIdSchema,
    'params'
  ),
  validate(
    skillStatusSchema,
    'body'
  ),
  updateSkillStatusController
);

/**
 * PATCH /api/v1/skills/:id
 */
router.patch(
  '/:id',
  validate(
    skillIdSchema,
    'params'
  ),
  validate(
    updateSkillSchema,
    'body'
  ),
  updateSkillController
);

/**
 * DELETE /api/v1/skills/:id
 */
router.delete(
  '/:id',
  validate(
    skillIdSchema,
    'params'
  ),
  deleteSkillController
);

export default router;