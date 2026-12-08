import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { requireModuleAccess } from "../../../config/rbac-policy.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as controller from "../controllers/integration.controller.js";

const router = Router();

router.use(auth, requireOrganization, requireModuleAccess("integrations", { writeRoles: ["SUPER_ADMIN", "DEVOPS"] }));

// Static routes MUST precede /:key
router.get("/overview", asyncHandler(controller.overview));
router.get("/sync-history", asyncHandler(controller.syncHistory));
router.post("/sync-history/:syncId/retry", asyncHandler(controller.retrySync));
router.get("/logs", asyncHandler(controller.logs));

// Marketplace & per-adapter routes
router.get("/", asyncHandler(controller.list));
router.get("/:key", asyncHandler(controller.detail));
router.put("/:key", asyncHandler(controller.save));
router.post("/:key/check", asyncHandler(controller.check));
router.post("/:key/sync", asyncHandler(controller.syncNow));
router.post("/:key/disconnect", asyncHandler(controller.disconnect));

export default router;
