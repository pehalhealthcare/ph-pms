import express from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getNextCode,
  getSprints,
  getSprint,
  create,
  update,
  updateStatus,
  remove,
} from '../controllers/sprint.controller.js';

import {
  sprintIdSchema,
  sprintListSchema,
  createSprintSchema,
  updateSprintSchema,
  updateSprintStatusSchema,
} from '../validators/sprint.validator.js';

const router = express.Router();

router.use(auth);

/**
 * Sprint Registry
 */
router.get(
  '/',
  validate(sprintListSchema, 'query'),
  getSprints
);

/**
 * Create Sprint
 */
router.post(
  '/',
  validate(createSprintSchema, 'body'),
  create
);

/**
 * Next Sprint Code
 */
router.get('/next-code', getNextCode);

/**
 * Sprint detail
 */
router.get(
  '/:id',
  validate(sprintIdSchema, 'params'),
  getSprint
);

/**
 * Update Sprint
 */
router.patch(
  '/:id',
  validate(sprintIdSchema, 'params'),
  validate(updateSprintSchema, 'body'),
  update
);

/**
 * Sprint Status
 */
router.patch(
  '/:id/status',
  validate(sprintIdSchema, 'params'),
  validate(
    updateSprintStatusSchema,
    'body'
  ),
  updateStatus
);

/**
 * Soft Delete
 */
router.delete(
  '/:id',
  validate(sprintIdSchema, 'params'),
  remove
);

export default router;