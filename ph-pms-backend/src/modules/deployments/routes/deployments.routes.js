import { Router } from "express";
import * as c from "../controllers/deployment.controller.js";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { requireModuleAccess } from "../../../config/rbac-policy.js";
import { asyncHandler } from "../../../utils/async-handler.js";

const r = Router();
r.use(auth);
r.use(requireOrganization);
r.use(requireModuleAccess("deployments", { writeRoles: ["SUPER_ADMIN", "CXO", "PM", "TL", "DEVOPS"] }));

r.get("/", asyncHandler(c.list));
r.post("/", asyncHandler(c.create));
r.patch("/environments/:envId", asyncHandler(c.updateEnvironment));
r.patch("/:id", asyncHandler(c.update));
r.post("/:id/transition", asyncHandler(c.transition));
r.delete("/:id", asyncHandler(c.remove));

export default r;
