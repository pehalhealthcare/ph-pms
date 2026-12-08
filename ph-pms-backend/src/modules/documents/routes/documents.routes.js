import fs from "fs";
import path from "path";
import multer from "multer";
import { Router } from "express";
import { auth } from "../../../middleware/auth.middleware.js";
import { requireOrganization } from "../../../middleware/organization.middleware.js";
import { asyncHandler } from "../../../utils/async-handler.js";
import * as controller from "../controllers/document.controller.js";

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "documents");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safeName = String(file.originalname || "file")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 120);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

const router = Router();

router.use(auth, requireOrganization);

// Static routes MUST come before /:id
router.get("/summary", asyncHandler(controller.summary));

router.get("/folders", asyncHandler(controller.listFolders));
router.post("/folders", asyncHandler(controller.createFolder));
router.patch("/folders/:folderId", asyncHandler(controller.updateFolder));
router.delete("/folders/:folderId", asyncHandler(controller.deleteFolder));

// Document collection
router.get("/", asyncHandler(controller.list));
router.post("/", upload.single("file"), asyncHandler(controller.create));

// Single document operations
router.get("/:id", asyncHandler(controller.getOne));
router.patch("/:id", asyncHandler(controller.update));
router.delete("/:id", asyncHandler(controller.archive));
router.post("/:id/copy", asyncHandler(controller.copy));
router.get("/:id/download", asyncHandler(controller.download));

// Versioning (DOC-004)
router.post("/:id/versions", upload.single("file"), asyncHandler(controller.uploadVersion));
router.post("/:id/versions/:versionId/restore", asyncHandler(controller.restoreVersion));

// Permissions (DOC-005)
router.patch("/:id/permissions", asyncHandler(controller.updatePermissions));

// Approval Workflow (DOC-Catg-WF-GDI)
router.patch("/:id/approval", asyncHandler(controller.transitionApproval));

export default router;
