import { Router } from 'express';

import { authenticate } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getDepartmentsController,
  getDepartmentController,
  createDepartmentController,
  updateDepartmentController,
  updateDepartmentStatusController,
  deleteDepartmentController,
} from '../controllers/department.controller.js';

import {
  departmentIdSchema,
  departmentListSchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentStatusSchema,
} from '../validators/department.validator.js';

const router = Router();

/**
 * Authentication required for all department routes.
 */
router.use(authenticate);

/**
 * GET /api/v1/departments
 */
router.get(
  '/',
  validate(departmentListSchema, 'query'),
  getDepartmentsController
);

/**
 * POST /api/v1/departments
 */
router.post(
  '/',
  validate(createDepartmentSchema, 'body'),
  createDepartmentController
);

/**
 * GET /api/v1/departments/:id
 */
router.get(
  '/:id',
  validate(departmentIdSchema, 'params'),
  getDepartmentController
);

/**
 * PATCH /api/v1/departments/:id/status
 */
router.patch(
  '/:id/status',
  validate(departmentIdSchema, 'params'),
  validate(departmentStatusSchema, 'body'),
  updateDepartmentStatusController
);

/**
 * PATCH /api/v1/departments/:id
 */
router.patch(
  '/:id',
  validate(departmentIdSchema, 'params'),
  validate(updateDepartmentSchema, 'body'),
  updateDepartmentController
);

/**
 * DELETE /api/v1/departments/:id
 */
router.delete(
  '/:id',
  validate(departmentIdSchema, 'params'),
  deleteDepartmentController
);

export default router;