import fs from "fs";
import * as service from "../services/document.service.js";
import { ok, created } from "../../../utils/api-response.js";

export async function summary(req, res) {
  const result = await service.getSummary(req.user, req.query);
  return ok(res, result, "Document summary retrieved successfully.");
}

export async function listFolders(req, res) {
  const result = await service.listFolders(req.user, req.query);
  return ok(res, result, "Folders retrieved successfully.");
}

export async function createFolder(req, res) {
  const result = await service.createFolder(req.body, req.user);
  return created(res, result, "Folder created successfully.");
}

export async function updateFolder(req, res) {
  const result = await service.updateFolder(req.params.folderId, req.body, req.user);
  return ok(res, result, "Folder updated successfully.");
}

export async function deleteFolder(req, res) {
  const result = await service.deleteFolder(req.params.folderId, req.user);
  return ok(res, result, "Folder deleted successfully.");
}

export async function list(req, res) {
  const result = await service.listDocuments(req.user, req.query);
  return ok(res, result.items, "Documents retrieved successfully.", 200, result.pagination);
}

export async function getOne(req, res) {
  const result = await service.getDocument(req.params.id, req.user);
  return ok(res, result, "Document retrieved successfully.");
}

export async function create(req, res) {
  const result = await service.createDocument(req.body, req.user, req.file || null);
  return created(res, result, "Document uploaded successfully.");
}

export async function update(req, res) {
  const result = await service.updateDocument(req.params.id, req.body, req.user);
  return ok(res, result, "Document updated successfully.");
}

export async function copy(req, res) {
  const result = await service.copyDocument(req.params.id, req.body || {}, req.user);
  return created(res, result, "Document copied successfully.");
}

export async function uploadVersion(req, res) {
  const result = await service.uploadNewVersion(req.params.id, req.body, req.user, req.file || null);
  return created(res, result, "New document version uploaded successfully.");
}

export async function restoreVersion(req, res) {
  const result = await service.restoreVersion(req.params.id, req.params.versionId, req.body, req.user);
  return ok(res, result, "Document version restored successfully.");
}

export async function updatePermissions(req, res) {
  const result = await service.updatePermissions(req.params.id, req.body, req.user);
  return ok(res, result, "Document permissions updated successfully.");
}

export async function transitionApproval(req, res) {
  const result = await service.transitionApproval(req.params.id, req.body, req.user);
  return ok(res, result, "Document approval workflow updated successfully.");
}

export async function download(req, res) {
  const fileInfo = await service.getFileForDownload(req.params.id, req.user, req.query.versionId || null);
  const inline = req.query.inline === "true" || req.query.inline === "1";

  if (fileInfo.localFilePath && fs.existsSync(fileInfo.localFilePath)) {
    res.setHeader("Content-Type", fileInfo.mimeType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(fileInfo.fileName || "document")}"`
    );
    return fs.createReadStream(fileInfo.localFilePath).pipe(res);
  }

  if (fileInfo.fileUrl) {
    return res.redirect(fileInfo.fileUrl);
  }

  if (fileInfo.textContent) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(fileInfo.fileName || "document.txt")}"`
    );
    return res.send(fileInfo.textContent);
  }

  return res.status(404).json({ success: false, message: "No downloadable file content attached." });
}

export async function archive(req, res) {
  const result = await service.archiveDocument(req.params.id, req.user);
  return ok(res, result, "Document archived successfully.");
}
