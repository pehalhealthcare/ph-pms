import { Router } from 'express';

import { authenticate } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getTeamsController,
  getTeamController,
  createTeamController,
  updateTeamController,
  updateTeamStatusController,
  deleteTeamController,
} from '../controllers/team.controller.js';

import {
  teamIdSchema,
  teamListSchema,
  createTeamSchema,
  updateTeamSchema,
  teamStatusSchema,
} from '../validators/team.validator.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v1/teams
 */
router.get(
  '/',
  validate(teamListSchema, 'query'),
  getTeamsController
);

/**
 * POST /api/v1/teams
 */
router.post(
  '/',
  validate(createTeamSchema, 'body'),
  createTeamController
);

/**
 * GET /api/v1/teams/:id
 */
router.get(
  '/:id',
  validate(teamIdSchema, 'params'),
  getTeamController
);

/**
 * PATCH /api/v1/teams/:id/status
 */
router.patch(
  '/:id/status',
  validate(teamIdSchema, 'params'),
  validate(teamStatusSchema, 'body'),
  updateTeamStatusController
);

/**
 * PATCH /api/v1/teams/:id
 */
router.patch(
  '/:id',
  validate(teamIdSchema, 'params'),
  validate(updateTeamSchema, 'body'),
  updateTeamController
);

/**
 * DELETE /api/v1/teams/:id
 */
router.delete(
  '/:id',
  validate(teamIdSchema, 'params'),
  deleteTeamController
);

export default router;