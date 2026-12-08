import { Router } from 'express';

import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validation.middleware.js';

import {
  projectStatusHistoryIdSchema,
  projectStatusHistoryListSchema,
  projectStatusHistoryByProjectSchema,
} from '../validators/project-status-history.validator.js';

import {
  getProjectStatusHistories,
  getProjectStatusHistory,
  getProjectStatusHistoryList,
} from '../controllers/project-status-history.controller.js';

const router = Router();


/**
 * =========================================================
 * AUTHENTICATION
 * =========================================================
 *
 * All project status history routes require
 * an authenticated user.
 */
router.use(auth);


/**
 * =========================================================
 * LIST PROJECT STATUS HISTORY
 * =========================================================
 *
 * GET /api/v1/project-status-history
 *
 * Supported filters:
 * - projectId
 * - changedBy
 * - previousStatus
 * - newStatus
 * - source
 * - action
 * - page
 * - limit
 * - sortOrder
 */
router.get(
  '/',
  validate(
    projectStatusHistoryListSchema,
    'query'
  ),
  getProjectStatusHistories
);


/**
 * =========================================================
 * GET PROJECT STATUS HISTORY BY ID
 * =========================================================
 *
 * GET /api/v1/project-status-history/:id
 */
router.get(
  '/:id',
  validate(
    projectStatusHistoryIdSchema,
    'params'
  ),
  getProjectStatusHistory
);


/**
 * =========================================================
 * GET HISTORY FOR SPECIFIC PROJECT
 * =========================================================
 *
 * GET /api/v1/projects/:projectId/status-history
 *
 * NOTE:
 * This route is registered separately in the
 * main project routes because its URL belongs
 * to the project resource.
 *
 * The controller is exported from this module
 * and can be reused there.
 */


export default router;

export {
  getProjectStatusHistoryList,
};