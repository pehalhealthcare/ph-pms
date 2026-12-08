import { Router } from "express";

import * as controller from "../controllers/organization.controller.js";
import * as workspaceController from "../controllers/orgWorkspace.controller.js";

import { auth } from "../../../middleware/auth.middleware.js";

import {
  requireOrganization,
} from "../../../middleware/organization.middleware.js";

import {
  validate,
} from "../../../middleware/validation.middleware.js";

import {
  asyncHandler,
} from "../../../utils/async-handler.js";

import {
  createOrganizationSchema,
  organizationIdSchema,
  organizationListQuerySchema,
  organizationStatusSchema,
  updateBrandingSchema,
  updateConfigurationSchema,
  updateOrganizationSchema,
  updatePreferencesSchema,
} from "../validators/organization.validator.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(auth);

/*
|--------------------------------------------------------------------------
| Bootstrap Organization
|--------------------------------------------------------------------------
| First-time authenticated admin may not have organizationId.
| Keep this route before requireOrganization.
*/

router.post(
  "/",
  validate(createOrganizationSchema, "body"),
  asyncHandler(controller.create)
);

/*
|--------------------------------------------------------------------------
| Organization Context Required
|--------------------------------------------------------------------------
*/

router.use(requireOrganization);

/*
|--------------------------------------------------------------------------
| List Organization
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  validate(organizationListQuerySchema, "query"),
  asyncHandler(controller.list)
);

/*
|--------------------------------------------------------------------------
| ORG-004: Locations / Branches
|--------------------------------------------------------------------------
*/
router.get("/locations", asyncHandler(workspaceController.listLocations));
router.post("/locations", asyncHandler(workspaceController.createLocation));
router.post("/locations/bulk-status", asyncHandler(workspaceController.bulkStatusLocations));
router.patch("/locations/:locationId", asyncHandler(workspaceController.updateLocation));
router.delete("/locations/:locationId", asyncHandler(workspaceController.deleteLocation));

/*
|--------------------------------------------------------------------------
| ORG-005: Holiday & Working Calendars
|--------------------------------------------------------------------------
*/
router.get("/calendars", asyncHandler(workspaceController.listCalendars));
router.post("/calendars", asyncHandler(workspaceController.createCalendar));
router.patch("/calendars/:calendarId", asyncHandler(workspaceController.updateCalendar));
router.delete("/calendars/:calendarId", asyncHandler(workspaceController.deleteCalendar));
router.post("/calendars/:calendarId/holidays", asyncHandler(workspaceController.addHoliday));
router.delete(
  "/calendars/:calendarId/holidays/:holidayId",
  asyncHandler(workspaceController.deleteHoliday)
);

/*
|--------------------------------------------------------------------------
| Get Organization By ID
|--------------------------------------------------------------------------
*/

router.get(
  "/:id",
  validate(organizationIdSchema, "params"),
  asyncHandler(controller.get)
);

/*
|--------------------------------------------------------------------------
| Update Organization Profile
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id",
  validate(organizationIdSchema, "params"),
  validate(updateOrganizationSchema, "body"),
  asyncHandler(controller.update)
);

/*
|--------------------------------------------------------------------------
| Update Branding
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/branding",
  validate(organizationIdSchema, "params"),
  validate(updateBrandingSchema, "body"),
  asyncHandler(controller.updateBranding)
);

/*
|--------------------------------------------------------------------------
| Update Configuration
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/configuration",
  validate(organizationIdSchema, "params"),
  validate(updateConfigurationSchema, "body"),
  asyncHandler(controller.updateConfiguration)
);

/*
|--------------------------------------------------------------------------
| Update Preferences
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/preferences",
  validate(organizationIdSchema, "params"),
  validate(updatePreferencesSchema, "body"),
  asyncHandler(controller.updatePreferences)
);

/*
|--------------------------------------------------------------------------
| Update Status
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/status",
  validate(organizationIdSchema, "params"),
  validate(organizationStatusSchema, "body"),
  asyncHandler(controller.updateStatus)
);

/*
|--------------------------------------------------------------------------
| Delete Organization
|--------------------------------------------------------------------------
*/

router.delete(
  "/:id",
  validate(organizationIdSchema, "params"),
  asyncHandler(controller.remove)
);

export default router;