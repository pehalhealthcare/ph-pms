import { Router } from "express";
import * as c from "../controllers/notification.controller.js";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { asyncHandler } from "../../../utils/async-handler.js";

const r = Router();

r.use(auth, requireOrganization);

// Static routes MUST come before /:id
r.get("/summary", asyncHandler(c.summary));
r.post("/mark-all-read", asyncHandler(c.markAllRead));

r.get("/preferences", asyncHandler(c.getPreferences));
r.patch("/preferences", asyncHandler(c.updatePreferences));
r.post("/test", asyncHandler(c.sendTest));

r.get("/templates", asyncHandler(c.listTemplates));
r.post("/templates", asyncHandler(c.createTemplate));
r.patch("/templates/:templateId", asyncHandler(c.updateTemplate));
r.delete("/templates/:templateId", asyncHandler(c.deleteTemplate));

// Collection & single notification routes
r.get("/", asyncHandler(c.list));
r.post("/", asyncHandler(c.create));
r.get("/:id", asyncHandler(c.get));
r.patch("/:id", asyncHandler(c.update));
r.patch("/:id/read", asyncHandler(c.markRead));
r.post("/:id/action", asyncHandler(c.performAction));
r.post("/:id/comments", asyncHandler(c.addComment));
r.delete("/:id", asyncHandler(c.remove));

export default r;
