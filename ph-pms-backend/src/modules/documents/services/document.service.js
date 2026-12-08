import fs from "fs";
import path from "path";
import crypto from "crypto";
import mongoose from "mongoose";
import { DocumentFolder, DocumentRecord } from "../models/document.model.js";
import { Project } from "../../projects/models/project.model.js";

function fail(message, statusCode = 400, code = "DOCUMENT_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function isValidId(val) {
  return Boolean(val && mongoose.Types.ObjectId.isValid(String(val)));
}

function cleanId(val) {
  return isValidId(val) ? String(val) : null;
}

function actorName(user) {
  return (
    user?.name ||
    user?.displayName ||
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "User"
  );
}

function scope(user) {
  const userId = user?._id ?? user?.id;
  const organizationId = user?.organizationId;
  if (!userId || !mongoose.isValidObjectId(userId)) {
    throw fail("Authentication required.", 401, "AUTH_REQUIRED");
  }
  if (!organizationId || !mongoose.isValidObjectId(organizationId)) {
    throw fail("Organization setup is required.", 403, "ORG_REQUIRED");
  }
  return { userId, organizationId };
}

function extractExt(fileName = "") {
  const ext = path.extname(fileName || "").replace(/^\./, "").toUpperCase();
  return ext || "FILE";
}

function bumpMinorVersion(ver = "v1.0") {
  const m = String(ver || "v1.0").match(/^v?(\d+)\.(\d+)/i);
  if (!m) return "v1.1";
  return `v${m[1]}.${Number(m[2]) + 1}`;
}

async function computeFolderPath(folderId) {
  if (!isValidId(folderId)) return "/";
  const parts = [];
  let cur = await DocumentFolder.findById(folderId).select("name parentId").lean();
  let guard = 0;
  while (cur && guard < 12) {
    parts.unshift(cur.name);
    cur = cur.parentId
      ? await DocumentFolder.findById(cur.parentId).select("name parentId").lean()
      : null;
    guard++;
  }
  return "/" + parts.join("/");
}

function parseJsonField(val, fallback) {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val !== "string") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

/* ==================== SUMMARY & CATEGORIES ==================== */

export async function getSummary(user, query = {}) {
  const { organizationId } = scope(user);
  const docFilter = { organizationId, archivedAt: null };
  const folderFilter = { organizationId, archivedAt: null };
  if (isValidId(query.projectId)) {
    docFilter.projectId = query.projectId;
    folderFilter.projectId = query.projectId;
  }

  const [docs, totalFolders] = await Promise.all([
    DocumentRecord.find(docFilter)
      .select("title docCode category status sizeBytes confidentiality currentVersion updatedAt uploadedByName fileName")
      .sort({ updatedAt: -1 })
      .lean(),
    DocumentFolder.countDocuments(folderFilter),
  ]);

  const totalSizeBytes = docs.reduce((s, d) => s + (Number(d.sizeBytes) || 0), 0);
  const byCategory = {};
  const byStatus = {};
  const byConfidentiality = {};

  for (const d of docs) {
    const cat = d.category || "MISC";
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    const st = d.status || "DRAFT";
    byStatus[st] = (byStatus[st] || 0) + 1;
    const conf = d.confidentiality || "INTERNAL";
    byConfidentiality[conf] = (byConfidentiality[conf] || 0) + 1;
  }

  return {
    totalDocuments: docs.length,
    totalFolders,
    totalSizeBytes,
    publishedCount: byStatus.PUBLISHED || 0,
    inReviewCount: byStatus.IN_REVIEW || 0,
    draftCount: byStatus.DRAFT || 0,
    byCategory,
    byStatus,
    byConfidentiality,
    recentDocuments: docs.slice(0, 8),
  };
}

/* ==================== FOLDERS ==================== */

export async function listFolders(user, query = {}) {
  const { organizationId } = scope(user);
  const filter = { organizationId, archivedAt: null };
  if (query.parentId === "ROOT") {
    filter.parentId = null;
  } else if (isValidId(query.parentId)) {
    filter.parentId = query.parentId;
  }
  if (isValidId(query.projectId)) {
    filter.projectId = query.projectId;
  }
  if (query.search) {
    const esc = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: esc, $options: "i" };
  }

  const folders = await DocumentFolder.find(filter)
    .populate("projectId", "projectName projectCode")
    .sort({ name: 1 })
    .lean();

  // Compute item counts per folder
  const folderIds = folders.map((f) => f._id);
  const [docCounts, subCounts] = await Promise.all([
    DocumentRecord.aggregate([
      { $match: { organizationId: new mongoose.Types.ObjectId(organizationId), archivedAt: null, folderId: { $in: folderIds } } },
      { $group: { _id: "$folderId", count: { $sum: 1 } } },
    ]),
    DocumentFolder.aggregate([
      { $match: { organizationId: new mongoose.Types.ObjectId(organizationId), archivedAt: null, parentId: { $in: folderIds } } },
      { $group: { _id: "$parentId", count: { $sum: 1 } } },
    ]),
  ]);

  const docMap = Object.fromEntries(docCounts.map((c) => [String(c._id), c.count]));
  const subMap = Object.fromEntries(subCounts.map((c) => [String(c._id), c.count]));

  return folders.map((f) => ({
    ...f,
    documentCount: docMap[String(f._id)] || 0,
    subfolderCount: subMap[String(f._id)] || 0,
  }));
}

export async function createFolder(body, user) {
  const { organizationId, userId } = scope(user);
  const name = String(body.name || "").trim();
  if (!name) throw fail("Folder name is required.", 400, "FOLDER_NAME_REQUIRED");

  const projectId = cleanId(body.projectId);
  let projectName = body.projectName || "";
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select("projectName").lean();
    if (p) projectName = p.projectName;
  }

  const folder = await DocumentFolder.create({
    organizationId,
    projectId,
    projectName,
    parentId: cleanId(body.parentId),
    name,
    description: body.description || "",
    color: body.color || "#f59e0b",
    createdBy: userId,
    createdByName: actorName(user),
  });

  return folder.toObject();
}

export async function updateFolder(id, body, user) {
  const { organizationId } = scope(user);
  const patch = {};
  if (body.name !== undefined) patch.name = String(body.name).trim();
  if (body.description !== undefined) patch.description = String(body.description);
  if (body.color !== undefined) patch.color = String(body.color);
  if (body.parentId !== undefined) patch.parentId = cleanId(body.parentId);

  const folder = await DocumentFolder.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    { $set: patch },
    { new: true }
  ).lean();
  if (!folder) throw fail("Folder not found.", 404, "FOLDER_NOT_FOUND");
  return folder;
}

export async function deleteFolder(id, user) {
  const { organizationId } = scope(user);
  const folder = await DocumentFolder.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    { $set: { archivedAt: new Date() } },
    { new: true }
  ).lean();
  if (!folder) throw fail("Folder not found.", 404, "FOLDER_NOT_FOUND");
  // Move any contained docs back to root so nothing is orphaned
  await DocumentRecord.updateMany(
    { organizationId, folderId: id, archivedAt: null },
    { $set: { folderId: null, folderPath: "/" } }
  );
  return folder;
}

/* ==================== DOCUMENTS CRUD ==================== */

export async function listDocuments(user, query = {}) {
  const { organizationId } = scope(user);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
  const filter = { organizationId, archivedAt: null };

  if (query.category && query.category !== "ALL") filter.category = query.category;
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.confidentiality && query.confidentiality !== "ALL") filter.confidentiality = query.confidentiality;
  if (isValidId(query.projectId)) filter.projectId = query.projectId;
  if (query.fileExtension && query.fileExtension !== "ALL") {
    filter.fileExtension = String(query.fileExtension).toUpperCase();
  }

  if (query.allFolders !== "true" && query.allFolders !== true) {
    if (query.folderId === "ROOT") {
      filter.folderId = null;
    } else if (isValidId(query.folderId)) {
      filter.folderId = query.folderId;
    }
  }

  if (query.search) {
    const escaped = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { docCode: { $regex: escaped, $options: "i" } },
      { fileName: { $regex: escaped, $options: "i" } },
      { description: { $regex: escaped, $options: "i" } },
      { tags: { $regex: escaped, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    DocumentRecord.find(filter)
      .select("-storagePublicId")
      .populate("uploadedBy", "name email")
      .populate("projectId", "projectName projectCode")
      .populate("folderId", "name")
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    DocumentRecord.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getDocument(id, user) {
  const { organizationId } = scope(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null })
    .select("-storagePublicId")
    .populate("uploadedBy", "name email")
    .populate("projectId", "projectName projectCode")
    .populate("folderId", "name parentId")
    .populate("requirementId", "requirementCode title")
    .populate("milestoneId", "milestoneCode title name")
    .populate("sprintId", "name sprintName")
    .lean();

  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");
  return doc;
}

export async function createDocument(body, user, file = null) {
  const { organizationId, userId } = scope(user);
  const by = actorName(user);

  const count = await DocumentRecord.countDocuments({ organizationId });
  const docCode = body.docCode || `DOC-${String(count + 1).padStart(3, "0")}`;

  const projectId = cleanId(body.projectId);
  let projectName = body.projectName || "";
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select("projectName").lean();
    if (p) projectName = p.projectName;
  }

  const folderId = cleanId(body.folderId);
  const folderPath = await computeFolderPath(folderId);

  const fileName = file?.originalname || String(body.fileName || body.title || "document").trim();
  const mimeType = file?.mimetype || body.mimeType || "application/octet-stream";
  const sizeBytes = file?.size ?? (Number(body.sizeBytes) || 1024);
  const localFilePath = file?.path || "";
  const storageProvider = file
    ? "LOCAL"
    : body.storageProvider || (body.fileUrl ? "EXTERNAL" : "LOCAL");
  const fileUrl = file ? "" : String(body.fileUrl || "").trim();
  const fileExtension = extractExt(fileName);

  // Read small text files into textContent for inline preview & diffing
  let textContent = typeof body.textContent === "string" ? body.textContent : "";
  if (
    !textContent &&
    localFilePath &&
    sizeBytes <= 200 * 1024 &&
    (mimeType.startsWith("text/") || ["TXT", "MD", "CSV", "JSON"].includes(fileExtension))
  ) {
    try {
      textContent = fs.readFileSync(localFilePath, "utf8");
    } catch {
      textContent = "";
    }
  }

  const tags = parseJsonField(body.tags, Array.isArray(body.tags) ? body.tags : []);
  const rawPermissions = parseJsonField(body.permissions, []);
  const permissions = Array.isArray(rawPermissions) && rawPermissions.length > 0
    ? rawPermissions
    : [
        {
          principalType: "USER",
          principalId: String(userId),
          name: by,
          email: user?.email || "",
          role: "OWNER",
          source: "DIRECT",
          allowDownload: true,
          allowPrint: true,
          allowCopy: true,
          allowShare: true,
          grantedBy: by,
        },
      ];

  const versionStr = String(body.currentVersion || body.version || "v1.0").trim() || "v1.0";
  const initialStatus = body.status || "DRAFT";
  const initialStage =
    initialStatus === "PUBLISHED"
      ? "PUBLISHED"
      : initialStatus === "IN_REVIEW"
      ? "TECHNICAL_REVIEW"
      : "DRAFT";

  const record = await DocumentRecord.create({
    organizationId,
    docCode,
    folderId,
    folderPath,
    projectId,
    projectName,
    requirementId: cleanId(body.requirementId),
    milestoneId: cleanId(body.milestoneId),
    sprintId: cleanId(body.sprintId),
    module: body.module || "",
    title: String(body.title || fileName).trim(),
    description: body.description || "",
    category: body.category || "BRD",
    tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
    confidentiality: body.confidentiality || "INTERNAL",
    retentionPeriod: body.retentionPeriod || "Project + 3 Years",
    ownerName: body.ownerName || by,
    fileName,
    fileUrl,
    localFilePath,
    storageProvider,
    mimeType,
    fileExtension,
    sizeBytes,
    textContent,
    currentVersion: versionStr,
    versions: [
      {
        version: versionStr,
        fileName,
        fileUrl,
        localFilePath,
        mimeType,
        sizeBytes,
        notes: body.versionNotes || "Initial upload",
        textSnapshot: textContent,
        uploadedBy: userId,
        uploadedByName: by,
      },
    ],
    status: initialStatus,
    approvalStage: initialStage,
    approvalHistory: [
      {
        stage: initialStage,
        action: initialStatus === "IN_REVIEW" ? "SUBMITTED_FOR_REVIEW" : initialStatus === "PUBLISHED" ? "PUBLISHED" : "CREATED",
        byName: by,
        comments: body.versionNotes || "Document created",
      },
    ],
    inheritanceMode: body.inheritanceMode || "INHERIT",
    allowExternalShare: Boolean(body.allowExternalShare === true || body.allowExternalShare === "true"),
    shareLinkToken: crypto.randomBytes(12).toString("hex"),
    permissions,
    activityLog: [
      {
        action: "UPLOADED",
        byName: by,
        details: `Uploaded ${fileName} (${versionStr}) to ${folderPath}`,
      },
    ],
    uploadedBy: userId,
    uploadedByName: by,
  });

  return getDocument(record._id, user);
}

export async function updateDocument(id, body, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  const changes = [];
  if (body.title !== undefined && body.title !== doc.title) {
    doc.title = String(body.title).trim();
    changes.push("title");
  }
  if (body.fileName !== undefined && body.fileName !== doc.fileName) {
    doc.fileName = String(body.fileName).trim();
    doc.fileExtension = extractExt(doc.fileName);
    changes.push("renamed file");
  }
  if (body.description !== undefined) doc.description = String(body.description);
  if (body.category !== undefined) doc.category = body.category;
  if (body.module !== undefined) doc.module = String(body.module);
  if (body.confidentiality !== undefined) doc.confidentiality = body.confidentiality;
  if (body.retentionPeriod !== undefined) doc.retentionPeriod = String(body.retentionPeriod);
  if (body.ownerName !== undefined) doc.ownerName = String(body.ownerName);
  if (body.tags !== undefined) doc.tags = Array.isArray(body.tags) ? body.tags : [];
  if (body.textContent !== undefined) doc.textContent = String(body.textContent);

  if (body.projectId !== undefined) {
    doc.projectId = cleanId(body.projectId);
    if (doc.projectId) {
      const p = await Project.findById(doc.projectId).select("projectName").lean();
      doc.projectName = p?.projectName || "";
    } else {
      doc.projectName = "";
    }
  }
  if (body.requirementId !== undefined) doc.requirementId = cleanId(body.requirementId);
  if (body.milestoneId !== undefined) doc.milestoneId = cleanId(body.milestoneId);
  if (body.sprintId !== undefined) doc.sprintId = cleanId(body.sprintId);

  if (body.folderId !== undefined) {
    const newFolderId = cleanId(body.folderId);
    doc.folderId = newFolderId;
    doc.folderPath = await computeFolderPath(newFolderId);
    changes.push(`moved to ${doc.folderPath}`);
  }

  doc.activityLog.push({
    action: "UPDATED",
    byName: by,
    details: changes.length > 0 ? `Updated ${changes.join(", ")}` : "Updated document metadata",
  });

  await doc.save();
  return getDocument(doc._id, user);
}

export async function copyDocument(id, body, user) {
  const { organizationId, userId } = scope(user);
  const by = actorName(user);
  const src = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null }).lean();
  if (!src) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  const count = await DocumentRecord.countDocuments({ organizationId });
  const docCode = `DOC-${String(count + 1).padStart(3, "0")}`;
  const targetFolderId = body.folderId !== undefined ? cleanId(body.folderId) : src.folderId;
  const folderPath = await computeFolderPath(targetFolderId);

  const created = await DocumentRecord.create({
    ...src,
    _id: undefined,
    createdAt: undefined,
    updatedAt: undefined,
    docCode,
    title: body.title || `${src.title} (Copy)`,
    folderId: targetFolderId,
    folderPath,
    status: "DRAFT",
    approvalStage: "DRAFT",
    shareLinkToken: crypto.randomBytes(12).toString("hex"),
    uploadedBy: userId,
    uploadedByName: by,
    activityLog: [
      {
        action: "COPIED",
        byName: by,
        details: `Copied from ${src.docCode || src.title} into ${folderPath}`,
      },
    ],
  });

  return getDocument(created._id, user);
}

/* ==================== VERSIONING (DOC-004) ==================== */

export async function uploadNewVersion(id, body, user, file = null) {
  const { organizationId, userId } = scope(user);
  const by = actorName(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  const nextVer = String(body.version || "").trim() || bumpMinorVersion(doc.currentVersion);
  const fileName = file?.originalname || String(body.fileName || doc.fileName).trim();
  const mimeType = file?.mimetype || body.mimeType || doc.mimeType;
  const sizeBytes = file?.size ?? (Number(body.sizeBytes) || doc.sizeBytes);
  const localFilePath = file?.path || (body.fileUrl ? "" : doc.localFilePath);
  const fileUrl = file ? "" : String(body.fileUrl || doc.fileUrl || "").trim();

  let textSnapshot = typeof body.textContent === "string" ? body.textContent : doc.textContent || "";
  if (file && localFilePath && sizeBytes <= 200 * 1024 && mimeType.startsWith("text/")) {
    try {
      textSnapshot = fs.readFileSync(localFilePath, "utf8");
    } catch {
      // keep existing
    }
  }

  doc.versions.push({
    version: nextVer,
    fileName,
    fileUrl,
    localFilePath,
    mimeType,
    sizeBytes,
    notes: body.notes || `Uploaded ${nextVer}`,
    textSnapshot,
    uploadedBy: userId,
    uploadedByName: by,
  });

  doc.currentVersion = nextVer;
  doc.fileName = fileName;
  doc.fileExtension = extractExt(fileName);
  doc.mimeType = mimeType;
  doc.sizeBytes = sizeBytes;
  if (localFilePath) doc.localFilePath = localFilePath;
  if (fileUrl) doc.fileUrl = fileUrl;
  doc.textContent = textSnapshot;

  doc.activityLog.push({
    action: "VERSION_UPLOADED",
    byName: by,
    details: `Uploaded ${nextVer} (${body.notes || "New version"})`,
  });

  await doc.save();
  return getDocument(doc._id, user);
}

export async function restoreVersion(id, versionId, body, user) {
  const { organizationId, userId } = scope(user);
  const by = actorName(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  const target = doc.versions.id(versionId);
  if (!target) throw fail("Version not found.", 404, "VERSION_NOT_FOUND");

  const reason = String(body.reason || "").trim();
  if (!reason) throw fail("Reason for restore is required.", 400, "RESTORE_REASON_REQUIRED");

  const newVer = bumpMinorVersion(doc.currentVersion);
  doc.versions.push({
    version: newVer,
    fileName: target.fileName,
    fileUrl: target.fileUrl,
    localFilePath: target.localFilePath,
    mimeType: target.mimeType,
    sizeBytes: target.sizeBytes,
    notes: `Restored from ${target.version}: ${reason}`,
    textSnapshot: target.textSnapshot || "",
    uploadedBy: userId,
    uploadedByName: by,
    restoredFrom: target.version,
  });

  doc.currentVersion = newVer;
  doc.fileName = target.fileName;
  doc.fileUrl = target.fileUrl;
  doc.localFilePath = target.localFilePath;
  doc.mimeType = target.mimeType;
  doc.sizeBytes = target.sizeBytes;
  doc.textContent = target.textSnapshot || "";

  doc.activityLog.push({
    action: "RESTORED_VERSION",
    byName: by,
    details: `Restored to ${target.version} as ${newVer} — Reason: ${reason}`,
  });

  await doc.save();
  return getDocument(doc._id, user);
}

/* ==================== PERMISSIONS (DOC-005) ==================== */

export async function updatePermissions(id, body, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  if (body.inheritanceMode) doc.inheritanceMode = body.inheritanceMode;
  if (body.allowExternalShare !== undefined) doc.allowExternalShare = Boolean(body.allowExternalShare);
  if (body.shareLinkExpiry !== undefined) {
    doc.shareLinkExpiry = body.shareLinkExpiry ? new Date(body.shareLinkExpiry) : null;
  }
  if (Array.isArray(body.permissions)) {
    doc.permissions = body.permissions.map((p) => ({
      principalType: p.principalType || "USER",
      principalId: p.principalId || "",
      name: p.name,
      email: p.email || "",
      role: p.role || "VIEWER",
      source: p.source || "DIRECT",
      allowDownload: p.allowDownload !== false,
      allowPrint: p.allowPrint !== false,
      allowCopy: p.allowCopy !== false,
      allowShare: Boolean(p.allowShare),
      expiresAt: p.expiresAt ? new Date(p.expiresAt) : null,
      grantedBy: p.grantedBy || by,
      grantedAt: p.grantedAt || new Date(),
    }));
  }

  doc.activityLog.push({
    action: "PERMISSIONS_UPDATED",
    byName: by,
    details: body.summary || `Updated permissions (${doc.permissions.length} principals, mode: ${doc.inheritanceMode})`,
  });

  await doc.save();
  return getDocument(doc._id, user);
}

/* ==================== APPROVAL WORKFLOW (DOC-Catg-WF-GDI) ==================== */

const NEXT_STAGE_MAP = {
  DRAFT: "TECHNICAL_REVIEW",
  SUBMITTED: "TECHNICAL_REVIEW",
  TECHNICAL_REVIEW: "PROJECT_REVIEW",
  PROJECT_REVIEW: "CLIENT_APPROVAL",
  CLIENT_APPROVAL: "PUBLISHED",
  PUBLISHED: "PUBLISHED",
};

export async function transitionApproval(id, body, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  const action = String(body.action || "").toUpperCase();
  const comments = String(body.comments || "").trim();

  if (action === "SUBMIT") {
    doc.status = "IN_REVIEW";
    doc.approvalStage = "TECHNICAL_REVIEW";
  } else if (action === "APPROVE") {
    const next = NEXT_STAGE_MAP[doc.approvalStage] || "PUBLISHED";
    doc.approvalStage = next;
    doc.status = next === "PUBLISHED" ? "PUBLISHED" : "IN_REVIEW";
  } else if (action === "PUBLISH") {
    doc.approvalStage = "PUBLISHED";
    doc.status = "PUBLISHED";
  } else if (action === "REQUEST_CHANGES") {
    doc.status = "CHANGES_REQUESTED";
    doc.approvalStage = "DRAFT";
  } else if (action === "REJECT") {
    doc.status = "REJECTED";
    doc.approvalStage = "DRAFT";
  } else {
    throw fail("Invalid approval action.", 400, "INVALID_APPROVAL_ACTION");
  }

  doc.approvalHistory.push({
    stage: doc.approvalStage,
    action,
    byName: by,
    comments,
  });

  doc.activityLog.push({
    action: `APPROVAL_${action}`,
    byName: by,
    details: `${action.replace(/_/g, " ")} → Stage: ${doc.approvalStage} (${doc.status})${comments ? ` — ${comments}` : ""}`,
  });

  await doc.save();
  return getDocument(doc._id, user);
}

/* ==================== DOWNLOAD / PREVIEW STREAM ==================== */

export async function getFileForDownload(id, user, versionId = null) {
  const { organizationId } = scope(user);
  const doc = await DocumentRecord.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");

  let target = {
    fileName: doc.fileName,
    fileUrl: doc.fileUrl,
    localFilePath: doc.localFilePath,
    mimeType: doc.mimeType,
    textContent: doc.textContent,
  };

  if (versionId) {
    const v = doc.versions.id(versionId);
    if (v) {
      target = {
        fileName: v.fileName,
        fileUrl: v.fileUrl,
        localFilePath: v.localFilePath,
        mimeType: v.mimeType,
        textContent: v.textSnapshot,
      };
    }
  }

  return target;
}

export async function archiveDocument(id, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  const record = await DocumentRecord.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    {
      $set: { archivedAt: new Date(), status: "ARCHIVED" },
      $push: { activityLog: { action: "DELETED", byName: by, details: "Archived / deleted document" } },
    },
    { new: true }
  ).lean();

  if (!record) throw fail("Document not found.", 404, "DOCUMENT_NOT_FOUND");
  return record;
}
