import express from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  getRequirements,
  getRequirement,
  getNextCode,
  create,
  update,
  updateStatus,
  getTraceability,
  remove,
} from '../controllers/requirement.controller.js';

import {
  requirementIdSchema,
  requirementListSchema,
  createRequirementSchema,
  updateRequirementSchema,
  updateRequirementStatusSchema,
  requirementTraceabilitySchema,
} from '../validators/requirement.validator.js';

const router = express.Router();

router.use(auth);

/**
 * REQ-001
 * Requirement Registry
 */
router.get(
  '/',
  validate(requirementListSchema, 'query'),
  getRequirements
);

/**
 * REQ-002 / REQ-003
 * Create / Detail
 */
router.post(
  '/',
  validate(createRequirementSchema, 'body'),
  create
);

/**
 * Auto-generate Next Requirement Code
 */
router.get('/next-code', getNextCode);

/**
 * Requirement detail
 */
router.get(
  '/:id',
  validate(requirementIdSchema, 'params'),
  validate(
    requirementTraceabilitySchema,
    'query'
  ),
  getRequirement
);

/**
 * Update requirement
 */
router.patch(
  '/:id',
  validate(requirementIdSchema, 'params'),
  validate(updateRequirementSchema, 'body'),
  update
);

/**
 * Requirement lifecycle status
 */
router.patch(
  '/:id/status',
  validate(requirementIdSchema, 'params'),
  validate(
    updateRequirementStatusSchema,
    'body'
  ),
  updateStatus
);

/**
 * REQ-006
 * Requirement Traceability Matrix
 */
router.get(
  '/:id/traceability',
  validate(requirementIdSchema, 'params'),
  validate(
    requirementTraceabilitySchema,
    'query'
  ),
  getTraceability
);

/**
 * Soft delete
 */
router.delete(
  '/:id',
  validate(requirementIdSchema, 'params'),
  remove
);

export default router;