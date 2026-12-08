import express from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getNextCode,
  getTasks,
  getTask,
  create,
  update,
  updateStatus,
  remove,
} from '../controllers/task.controller.js';

import {
  taskIdSchema,
  taskListSchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from '../validators/task.validator.js';

const router = express.Router();

router.use(auth);

router.get(
  '/next-code',
  getNextCode
);

/**
 * Task Registry / Kanban
 */
router.get(
  '/',
  validate(taskListSchema, 'query'),
  getTasks
);

/**
 * Create Task
 */
router.post(
  '/',
  validate(createTaskSchema, 'body'),
  create
);

/**
 * Task Detail
 */
router.get(
  '/:id',
  validate(taskIdSchema, 'params'),
  getTask
);

/**
 * Update Task
 */
router.patch(
  '/:id',
  validate(taskIdSchema, 'params'),
  validate(updateTaskSchema, 'body'),
  update
);

/**
 * Task Status / Kanban movement
 */
router.patch(
  '/:id/status',
  validate(taskIdSchema, 'params'),
  validate(
    updateTaskStatusSchema,
    'body'
  ),
  updateStatus
);

/**
 * Soft Delete
 */
router.delete(
  '/:id',
  validate(taskIdSchema, 'params'),
  remove
);

export default router;