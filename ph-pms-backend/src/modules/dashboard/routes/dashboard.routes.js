import { Router } from "express";

import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { asyncHandler } from "../../../utils/async-handler.js";

import * as controller from "../controllers/dashboard.controller.js";
import * as workbenchController from "../controllers/workbench.controller.js";

const router = Router();

/**
 * All dashboard APIs require:
 *
 * 1. Authentication
 * 2. Organization context
 */
router.use(auth);
router.use(requireOrganization);

router.get(
  "/overview",
  asyncHandler(controller.overview)
);

router.get("/pm", asyncHandler(workbenchController.pmDashboard));
router.get("/tl", asyncHandler(workbenchController.teamLeadDashboard));
router.get("/my-work", asyncHandler(workbenchController.myWorkDashboard));
router.get("/portfolio", asyncHandler(workbenchController.portfolioDashboard));

export default router;