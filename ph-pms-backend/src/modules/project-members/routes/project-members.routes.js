
import { Router } from 'express';

import * as controller from '../controllers/projectMember.controller.js';

import {
  auth,
} from '../../../middleware/auth.middleware.js';

import {
  requireOrganization,
} from '../../../middleware/organization.middleware.js';

import {
  asyncHandler,
} from '../../../utils/async-handler.js';

const router = Router();

router.use(auth);
router.use(requireOrganization);

router.get(
  '/',
  asyncHandler(controller.list)
);

router.get(
  '/:id',
  asyncHandler(controller.get)
);

router.post(
  '/',
  asyncHandler(controller.create)
);

router.patch(
  '/:id',
  asyncHandler(controller.update)
);

router.delete(
  '/:id',
  asyncHandler(controller.remove)
);

export default router;
