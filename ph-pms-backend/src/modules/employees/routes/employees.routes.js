import { Router } from 'express';

import { authenticate } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getEmployeesController,
  getEmployeeController,
  createEmployeeController,
  updateEmployeeController,
  updateEmployeeStatusController,
  deleteEmployeeController,
} from '../controllers/employee.controller.js';

import {
  employeeIdSchema,
  employeeListSchema,
  createEmployeeSchema,
  updateEmployeeSchema,
  employeeStatusSchema,
} from '../validators/employee.validator.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v1/employees
 */
router.get(
  '/',
  validate(
    employeeListSchema,
    'query'
  ),
  getEmployeesController
);

/**
 * POST /api/v1/employees
 */
router.post(
  '/',
  validate(
    createEmployeeSchema,
    'body'
  ),
  createEmployeeController
);

/**
 * GET /api/v1/employees/:id
 */
router.get(
  '/:id',
  validate(
    employeeIdSchema,
    'params'
  ),
  getEmployeeController
);

/**
 * PATCH /api/v1/employees/:id/status
 */
router.patch(
  '/:id/status',
  validate(
    employeeIdSchema,
    'params'
  ),
  validate(
    employeeStatusSchema,
    'body'
  ),
  updateEmployeeStatusController
);

/**
 * PATCH /api/v1/employees/:id
 */
router.patch(
  '/:id',
  validate(
    employeeIdSchema,
    'params'
  ),
  validate(
    updateEmployeeSchema,
    'body'
  ),
  updateEmployeeController
);

/**
 * DELETE /api/v1/employees/:id
 */
router.delete(
  '/:id',
  validate(
    employeeIdSchema,
    'params'
  ),
  deleteEmployeeController
);

export default router;