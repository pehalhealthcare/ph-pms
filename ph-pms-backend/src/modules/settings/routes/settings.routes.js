import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { requireModuleAccess } from "../../../config/rbac-policy.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as c from "../controllers/setting.controller.js";

const r = Router();
r.use(auth, requireOrganization, requireModuleAccess("settings", { writeRoles: ["SUPER_ADMIN"] }));

// ADM-001 General Settings
r.get("/general", asyncHandler(c.getGeneral));
r.patch("/general", asyncHandler(c.updateGeneral));
r.post("/general/backup", asyncHandler(c.runBackup));
r.post("/general/reset", asyncHandler(c.resetGeneral));

// ADM-002 Workflows
r.get("/workflows", asyncHandler(c.listWorkflows));
r.post("/workflows", asyncHandler(c.createWorkflow));
r.patch("/workflows/:id", asyncHandler(c.updateWorkflow));
r.delete("/workflows/:id", asyncHandler(c.deleteWorkflow));

// ADM-003 Master Data
r.get("/master-data", asyncHandler(c.listMasterData));
r.post("/master-data", asyncHandler(c.createMasterData));
r.patch("/master-data/:id", asyncHandler(c.updateMasterData));
r.delete("/master-data/:id", asyncHandler(c.deleteMasterData));

// ADM-004 Live System Health
r.get("/health", asyncHandler(c.health));

// ADM-005 Feature Flags
r.get("/feature-flags", asyncHandler(c.listFlags));
r.post("/feature-flags", asyncHandler(c.createFlag));
r.patch("/feature-flags/:id", asyncHandler(c.updateFlag));
r.delete("/feature-flags/:id", asyncHandler(c.deleteFlag));

export default r;
