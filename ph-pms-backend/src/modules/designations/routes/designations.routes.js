import { Router } from 'express';

import { authenticate } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getDesignationsController,
  getDesignationController,
  createDesignationController,
  updateDesignationController,
  updateDesignationStatusController,
  deleteDesignationController,
} from '../controllers/designation.controller.js';

import {
  designationIdSchema,
  designationListSchema,
  createDesignationSchema,
  updateDesignationSchema,
  designationStatusSchema,
} from '../validators/designation.validator.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/v1/designations
 */
router.get(
  '/',
  validate(
    designationListSchema,
    'query'
  ),
  getDesignationsController
);

/**
 * POST /api/v1/designations
 */
router.post(
  '/',
  validate(
    createDesignationSchema,
    'body'
  ),
  createDesignationController
);

/**
 * GET /api/v1/designations/:id
 */
router.get(
  '/:id',
  validate(
    designationIdSchema,
    'params'
  ),
  getDesignationController
);

/**
 * PATCH /api/v1/designations/:id/status
 */
router.patch(
  '/:id/status',
  validate(
    designationIdSchema,
    'params'
  ),
  validate(
    designationStatusSchema,
    'body'
  ),
  updateDesignationStatusController
);

/**
 * PATCH /api/v1/designations/:id
 */
router.patch(
  '/:id',
  validate(
    designationIdSchema,
    'params'
  ),
  validate(
    updateDesignationSchema,
    'body'
  ),
  updateDesignationController
);

/**
 * DELETE /api/v1/designations/:id
 */
router.delete(
  '/:id',
  validate(
    designationIdSchema,
    'params'
  ),
  deleteDesignationController
);

export default router;