import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { requireModuleAccess } from "../../../config/rbac-policy.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as controller from "../controllers/audit.controller.js";

const router = Router();

router.use(auth, requireOrganization, requireModuleAccess("audit", { writeRoles: ["SUPER_ADMIN", "CXO"] }));

// Static routes MUST come before /:id
router.get("/summary", asyncHandler(controller.summary));
router.get("/security", asyncHandler(controller.security));
router.post("/security/alerts", asyncHandler(controller.createAlert));
router.patch("/security/alerts/:alertId", asyncHandler(controller.updateAlert));

router.get("/policy", asyncHandler(controller.getPolicy));
router.patch("/policy", asyncHandler(controller.updatePolicy));

router.post("/record-export", asyncHandler(controller.recordExport));

// Immutable Audit Log list & detail (NO update/delete routes on AuditLog by design)
router.get("/", asyncHandler(controller.list));
router.get("/:id", asyncHandler(controller.detail));

export default router;
