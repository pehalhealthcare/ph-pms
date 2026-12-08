import { Router } from 'express';

import { auth } from '../../../middleware/auth.middleware.js';

import {
  getBrds,
  getBrd,
  getNextCode,
  create,
  update,
  remove,
} from '../controllers/brd.controller.js';

import {
  brdIdSchema,
  brdListSchema,
  createBrdSchema,
  updateBrdSchema,
} from '../validators/brd.validator.js';

import { validate } from '../../../middleware/validation.middleware.js';

const router = Router();

router.use(auth);


/**
 * GET /api/v1/brds/next-code
 */
router.get(
  '/next-code',
  getNextCode
);


/**
 * GET /api/v1/brds
 */
router.get(
  '/',
  validate(
    brdListSchema,
    'query'
  ),
  getBrds
);


/**
 * GET /api/v1/brds/:id
 */
router.get(
  '/:id',
  validate(
    brdIdSchema,
    'params'
  ),
  validate(
    brdListSchema.pick({
      organizationId: true,
    }),
    'query'
  ),
  getBrd
);


/**
 * POST /api/v1/brds
 */
router.post(
  '/',
  validate(
    createBrdSchema,
    'body'
  ),
  create
);


/**
 * PATCH /api/v1/brds/:id
 */
router.patch(
  '/:id',
  validate(
    brdIdSchema,
    'params'
  ),
  validate(
    updateBrdSchema,
    'body'
  ),
  update
);


/**
 * DELETE /api/v1/brds/:id
 */
router.delete(
  '/:id',
  validate(
    brdIdSchema,
    'params'
  ),
  remove
);


export default router;