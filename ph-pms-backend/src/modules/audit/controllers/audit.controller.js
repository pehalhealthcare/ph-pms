import * as service from "../services/audit.service.js";
import { ok, created } from "../../../utils/api-response.js";

function reqMeta(req) {
  return {
    ipAddress: req.ip || req.headers["x-forwarded-for"] || null,
    userAgent: req.headers["user-agent"] || null,
  };
}

export async function summary(req, res) {
  const data = await service.getExplorerSummary(req.user, req.query);
  return ok(res, data, "Audit summary retrieved successfully.");
}

export async function list(req, res) {
  const result = await service.listAuditEvents(req.user, req.query);
  return ok(res, result.items, "Audit log retrieved successfully.", 200, result.pagination);
}

export async function detail(req, res) {
  const data = await service.getAuditEventDetail(req.params.id, req.user);
  return ok(res, data, "Audit event detail retrieved successfully.");
}

export async function security(req, res) {
  const data = await service.getSecurityActivity(req.user, req.query);
  return ok(res, data, "Security activity retrieved successfully.");
}

export async function createAlert(req, res) {
  const data = await service.createSecurityAlert(req.body, req.user, reqMeta(req));
  return created(res, data, "Security alert created.");
}

export async function updateAlert(req, res) {
  const data = await service.updateSecurityAlert(req.params.alertId, req.body, req.user, reqMeta(req));
  return ok(res, data, "Security alert updated.");
}

export async function getPolicy(req, res) {
  const data = await service.getRetentionPolicy(req.user);
  return ok(res, data, "Audit retention policy retrieved.");
}

export async function updatePolicy(req, res) {
  const data = await service.updateRetentionPolicy(req.body, req.user, reqMeta(req));
  return ok(res, data, "Audit retention policy updated.");
}

export async function recordExport(req, res) {
  const data = await service.recordAuditExport(req.body, req.user, reqMeta(req));
  return created(res, data, "Audit export logged.");
}
