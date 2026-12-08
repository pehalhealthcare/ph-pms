import {
  Router,
} from "express";

import {
  auth,
} from "../../../middleware/auth.middleware.js";

import {
  requirePermission,
} from "../../../middleware/permission.middleware.js";

import {
  asyncHandler,
} from "../../../utils/async-handler.js";

import * as controller
  from "../controllers/permission.controller.js";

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
 * PERMISSION CATALOG
 * ============================================================
 *
 * Permissions are system-level definitions.
 *
 * Therefore we do NOT apply requireOrganization()
 * here.
 *
 * Access to modify the catalog itself is protected
 * by RBAC permissions.
 *
 * ============================================================
 */

/*
 * LIST
 *
 * GET /api/v1/permissions
 */

router.get(
  "/",
  requirePermission(
    "RBAC.PERMISSIONS.VIEW"
  ),
  asyncHandler(
    controller.list
  )
);

/*
 * DETAILS
 *
 * GET /api/v1/permissions/:id
 */

router.get(
  "/:id",
  requirePermission(
    "RBAC.PERMISSIONS.VIEW"
  ),
  asyncHandler(
    controller.get
  )
);

/*
 * CREATE
 *
 * POST /api/v1/permissions
 */

router.post(
  "/",
  requirePermission(
    "RBAC.PERMISSIONS.CREATE"
  ),
  asyncHandler(
    controller.create
  )
);

/*
 * UPDATE
 *
 * PATCH /api/v1/permissions/:id
 */

router.patch(
  "/:id",
  requirePermission(
    "RBAC.PERMISSIONS.UPDATE"
  ),
  asyncHandler(
    controller.update
  )
);

/*
 * DELETE
 *
 * DELETE /api/v1/permissions/:id
 */

router.delete(
  "/:id",
  requirePermission(
    "RBAC.PERMISSIONS.DELETE"
  ),
  asyncHandler(
    controller.remove
  )
);

export default router;