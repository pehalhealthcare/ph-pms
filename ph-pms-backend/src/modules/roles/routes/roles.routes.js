import {
  Router,
} from "express";

import {
  auth,
} from "../../../middleware/auth.middleware.js";

import {
  requireOrganization,
} from "../../../middleware/organization.middleware.js";

import {
  requirePermission,
} from "../../../middleware/permission.middleware.js";

import {
  asyncHandler,
} from "../../../utils/async-handler.js";

import * as controller
  from "../controllers/role.controller.js";

const router =
  Router();

/*
 * ============================================================
 * AUTHENTICATION
 * ============================================================
 */

router.use(auth);

/*
 * ============================================================
 * ORGANIZATION CONTEXT
 * ============================================================
 */

router.use(
  requireOrganization
);

/*
 * ============================================================
 * ROLE LIST
 * ============================================================
 *
 * GET /api/v1/roles
 */

router.get(
  "/",
  requirePermission(
    "RBAC.ROLES.VIEW"
  ),
  asyncHandler(
    controller.list
  )
);

/*
 * ============================================================
 * ROLE DETAILS
 * ============================================================
 *
 * IMPORTANT:
 * /:id is after /
 */

router.get(
  "/:id",
  requirePermission(
    "RBAC.ROLES.VIEW"
  ),
  asyncHandler(
    controller.get
  )
);

/*
 * ============================================================
 * CREATE ROLE
 * ============================================================
 *
 * POST /api/v1/roles
 */

router.post(
  "/",
  requirePermission(
    "RBAC.ROLES.CREATE"
  ),
  asyncHandler(
    controller.create
  )
);

/*
 * ============================================================
 * UPDATE ROLE
 * ============================================================
 *
 * PATCH /api/v1/roles/:id
 */

router.patch(
  "/:id",
  requirePermission(
    "RBAC.ROLES.UPDATE"
  ),
  asyncHandler(
    controller.update
  )
);

/*
 * ============================================================
 * DELETE ROLE
 * ============================================================
 *
 * DELETE /api/v1/roles/:id
 */

router.delete(
  "/:id",
  requirePermission(
    "RBAC.ROLES.DELETE"
  ),
  asyncHandler(
    controller.remove
  )
);

export default router;