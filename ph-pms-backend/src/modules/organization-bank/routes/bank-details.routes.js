import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { validate } from "../../../middleware/validation.middleware.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as controller from "../controllers/bank-details.controller.js";
import { bankDetailsBodySchema } from "../validators/bank-details.validator.js";

const router = Router();

router.use(auth, requireOrganization);

router.get("/", asyncHandler(controller.get));

router.put(
  "/",
  validate(bankDetailsBodySchema, "body"),
  asyncHandler(controller.save)
);

export default router;