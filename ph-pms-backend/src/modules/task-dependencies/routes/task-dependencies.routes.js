import express from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getTaskDependencies,
  getTaskDependency,
  create,
  update,
  remove,
} from '../controllers/taskDependency.controller.js';

import {
  taskDependencyIdSchema,
  taskDependencyListSchema,
  createTaskDependencySchema,
  updateTaskDependencySchema,
} from '../validators/task-dependency.validator.js';

const router = express.Router();

router.use(auth);

/**
 * Dependency Registry
 */
router.get(
  '/',
  validate(
    taskDependencyListSchema,
    'query'
  ),
  getTaskDependencies
);

/**
 * Create Dependency
 */
router.post(
  '/',
  validate(
    createTaskDependencySchema,
    'body'
  ),
  create
);

/**
 * Dependency Detail
 */
router.get(
  '/:id',
  validate(
    taskDependencyIdSchema,
    'params'
  ),
  getTaskDependency
);

/**
 * Update Dependency
 */
router.patch(
  '/:id',
  validate(
    taskDependencyIdSchema,
    'params'
  ),
  validate(
    updateTaskDependencySchema,
    'body'
  ),
  update
);

/**
 * Soft Delete
 */
router.delete(
  '/:id',
  validate(
    taskDependencyIdSchema,
    'params'
  ),
  remove
);

export default router;