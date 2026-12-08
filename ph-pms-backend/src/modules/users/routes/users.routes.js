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
  from "../controllers/user.controller.js";

const router =
  Router();

/*
|--------------------------------------------------------------------------
| AUTHENTICATION
|--------------------------------------------------------------------------
*/

router.use(auth);

/*
|--------------------------------------------------------------------------
| TENANT CONTEXT
|--------------------------------------------------------------------------
*/

router.use(
  requireOrganization
);

/*
|--------------------------------------------------------------------------
| RBAC-001 — USER REGISTRY
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  requirePermission(
    "RBAC.USERS.VIEW"
  ),
  asyncHandler(
    controller.listUsers
  )
);

/*
|--------------------------------------------------------------------------
| USER STATS
|--------------------------------------------------------------------------
*/

router.get(
  "/stats",
  requirePermission(
    "RBAC.USERS.VIEW"
  ),
  asyncHandler(
    controller.stats
  )
);

/*
|--------------------------------------------------------------------------
| RBAC-002 — CREATE USER
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  requirePermission(
    "RBAC.USERS.CREATE"
  ),
  asyncHandler(
    controller.createUser
  )
);

/*
|--------------------------------------------------------------------------
| RBAC-002 — UPDATE USER
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id",
  requirePermission(
    "RBAC.USERS.UPDATE"
  ),
  asyncHandler(
    controller.updateUser
  )
);

/*
|--------------------------------------------------------------------------
| USER DETAILS
|--------------------------------------------------------------------------
*/

router.get(
  "/:id",
  requirePermission(
    "RBAC.USERS.VIEW"
  ),
  asyncHandler(
    controller.getUser
  )
);

export default router;