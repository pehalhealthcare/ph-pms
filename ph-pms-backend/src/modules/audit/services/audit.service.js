import crypto from "crypto";
import mongoose from "mongoose";
import { AuditLog, AuditPolicy, SecurityAlert } from "../models/audit.model.js";

function fail(message, statusCode = 400, code = "AUDIT_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
}

function actorNameOf(user) {
  return (
    user?.name ||
    user?.displayName ||
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "System"
  );
}

function getScope(user) {
  const actorId = user?._id ?? user?.id;
  const organizationId = user?.organizationId;
  if (!actorId || !mongoose.isValidObjectId(actorId)) {
    throw fail("Authentication required.", 401, "AUTH_REQUIRED");
  }
  if (!organizationId || !mongoose.isValidObjectId(organizationId)) {
    throw fail("Organization setup is required.", 403, "ORG_REQUIRED");
  }
  return { actorId, organizationId };
}

function deriveCategory(action = "", resourceType = "") {
  const a = String(action).toUpperCase();
  const r = String(resourceType).toUpperCase();
  if (a.includes("LOGIN") || a.includes("PASSWORD") || a.includes("MFA") || a.includes("SECURITY") || a.includes("LOCK") || a.includes("BLOCK")) {
    return "SECURITY";
  }
  if (a.includes("ROLE") || a.includes("PERM")) return "ACCESS_CONTROL";
  if (a.includes("EXPORT")) return "EXPORT";
  if (a.includes("APPROV") || a.includes("REJECT")) return "APPROVAL";
  if (a.includes("CREATE") || a.includes("UPDATE") || a.includes("DELETE") || r.includes("PROJECT") || r.includes("TASK")) {
    return "DATA_CHANGE";
  }
  return "SYSTEM";
}

function deriveSeverity(action = "", outcome = "SUCCESS") {
  const a = String(action).toUpperCase();
  if (outcome === "FAILURE" || outcome === "BLOCKED") return "HIGH";
  if (a.includes("DELETE") || a.includes("ROLE") || a.includes("PERM") || a.includes("POLICY") || a.includes("LOCK")) {
    return "MEDIUM";
  }
  if (a.includes("SECURITY_INCIDENT") || a.includes("BREACH")) return "CRITICAL";
  return "INFO";
}

function computeHash(payload) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")
    .slice(0, 32);
}

/**
 * Append-only server-side audit writer.
 * Backward compatible with all existing callers across the backend.
 */
export async function writeAuditEvent({
  organizationId,
  actorId = null,
  actorName = "",
  actorEmail = "",
  actorRole = "",
  action,
  module = "",
  resourceType,
  resourceId = null,
  outcome = "SUCCESS",
  severity = "",
  category = "",
  source = "PMS_WEB",
  description = "",
  previousValue = null,
  newValue = null,
  requestId = null,
  correlationId = null,
  sessionId = null,
  ipAddress = null,
  userAgent = null,
  metadata = {},
}) {
  if (!mongoose.isValidObjectId(organizationId)) {
    throw fail("Valid organizationId is required for audit.", 422, "INVALID_ORG_ID");
  }
  if (actorId && !mongoose.isValidObjectId(actorId)) {
    throw fail("Invalid audit actor.", 422, "INVALID_ACTOR_ID");
  }

  const safeMetadata = {};
  const allowedKeys = [
    "field",
    "changes",
    "provider",
    "status",
    "fileName",
    "documentId",
    "integrationKey",
    "reasonCode",
    "format",
    "rowCount",
    "alertCode",
  ];
  for (const key of allowedKeys) {
    if (metadata && Object.hasOwn(metadata, key)) {
      const value = metadata[key];
      if (["string", "number", "boolean"].includes(typeof value) || value === null) {
        safeMetadata[key] = value;
      }
    }
  }

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = String(Math.floor(100000 + Math.random() * 900000));
  const eventCode = `AUD-${datePart}-${randPart}`;
  const resolvedModule = module || resourceType || "System";
  const resolvedSeverity = severity || deriveSeverity(action, outcome);
  const resolvedCategory = category || deriveCategory(action, resourceType);
  const recordHash = computeHash({
    organizationId: String(organizationId),
    eventCode,
    actorId: actorId ? String(actorId) : null,
    action,
    resourceType,
    resourceId,
    outcome,
    ts: Date.now(),
  });

  return AuditLog.create({
    organizationId,
    eventCode,
    actorId,
    actorName,
    actorEmail,
    actorRole,
    action,
    module: resolvedModule,
    resourceType,
    resourceId: resourceId == null ? null : String(resourceId),
    outcome,
    severity: resolvedSeverity,
    category: resolvedCategory,
    source,
    description: description || `${action} on ${resourceType}${resourceId ? ` (${resourceId})` : ""}`,
    previousValue,
    newValue,
    requestId,
    correlationId: correlationId || requestId,
    sessionId,
    ipAddress,
    userAgent,
    recordHash,
    metadata: safeMetadata,
  });
}

/* ==================== AUD-001: EXPLORER SUMMARY & LIST ==================== */

export async function getExplorerSummary(user, query = {}) {
  const { organizationId } = getScope(user);
  const days = Math.min(90, Math.max(7, Number(query.days) || 30));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [events, openAlertsCount] = await Promise.all([
    AuditLog.find({ organizationId, createdAt: { $gte: since } })
      .select("actorId actorName action module resourceType outcome severity category createdAt")
      .lean(),
    SecurityAlert.countDocuments({ organizationId, status: { $in: ["OPEN", "INVESTIGATING"] } }),
  ]);

  const actorSet = new Set();
  const moduleCounts = {};
  const severityCounts = { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  const dailyMap = {};
  let criticalEvents = 0;
  let dataChanges = 0;
  let failedEvents = 0;

  for (let i = 13; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    dailyMap[dt.toISOString().slice(0, 10)] = 0;
  }

  for (const ev of events) {
    if (ev.actorId) actorSet.add(String(ev.actorId));
    else if (ev.actorName) actorSet.add(ev.actorName);

    const mod = ev.module || ev.resourceType || "System";
    moduleCounts[mod] = (moduleCounts[mod] || 0) + 1;

    const sev = ev.severity || "INFO";
    if (sev in severityCounts) severityCounts[sev]++;
    if (sev === "HIGH" || sev === "CRITICAL") criticalEvents++;
    if (ev.category === "DATA_CHANGE") dataChanges++;
    if (ev.outcome === "FAILURE" || ev.outcome === "BLOCKED") failedEvents++;

    const key = ev.createdAt ? new Date(ev.createdAt).toISOString().slice(0, 10) : "";
    if (key in dailyMap) dailyMap[key]++;
  }

  const moduleBreakdown = Object.entries(moduleCounts)
    .map(([module, count]) => ({
      module,
      count,
      pct: events.length > 0 ? Math.round((count / events.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const dailyTrend = Object.entries(dailyMap).map(([date, count]) => ({ date, count }));

  return {
    kpis: {
      totalEvents: events.length,
      usersInvolved: actorSet.size,
      criticalEvents,
      dataChanges,
      failedEvents,
      openAlerts: openAlertsCount,
    },
    severityCounts,
    moduleBreakdown,
    dailyTrend,
  };
}

export async function listAuditEvents(user, query = {}) {
  const { organizationId } = getScope(user);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));

  const filter = { organizationId };
  if (query.action && query.action !== "ALL") filter.action = String(query.action).toUpperCase();
  if (query.module && query.module !== "ALL") {
    filter.$or = [{ module: query.module }, { resourceType: query.module }];
  }
  if (query.resourceType && query.resourceType !== "ALL") filter.resourceType = query.resourceType;
  if (query.severity && query.severity !== "ALL") filter.severity = String(query.severity).toUpperCase();
  if (query.outcome && query.outcome !== "ALL") filter.outcome = String(query.outcome).toUpperCase();
  if (query.category && query.category !== "ALL") filter.category = String(query.category).toUpperCase();
  if (isValidId(query.actorId)) filter.actorId = query.actorId;
  if (query.ipAddress) filter.ipAddress = { $regex: String(query.ipAddress).trim(), $options: "i" };

  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) {
      const d = new Date(query.from);
      if (!Number.isNaN(d.getTime())) filter.createdAt.$gte = d;
    }
    if (query.to) {
      const d = new Date(query.to);
      if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = d;
      }
    }
    if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
  }

  if (query.search) {
    const esc = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchOr = [
      { eventCode: { $regex: esc, $options: "i" } },
      { action: { $regex: esc, $options: "i" } },
      { module: { $regex: esc, $options: "i" } },
      { resourceType: { $regex: esc, $options: "i" } },
      { resourceId: { $regex: esc, $options: "i" } },
      { description: { $regex: esc, $options: "i" } },
      { actorName: { $regex: esc, $options: "i" } },
      { ipAddress: { $regex: esc, $options: "i" } },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actorId", "name email role")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

/* ==================== AUD-002: EVENT DETAIL + RELATED EVENTS ==================== */

export async function getAuditEventDetail(id, user) {
  const { organizationId } = getScope(user);
  if (!isValidId(id)) throw fail("Invalid audit event ID.", 400, "INVALID_ID");

  const event = await AuditLog.findOne({ _id: id, organizationId })
    .populate("actorId", "name email role")
    .lean();
  if (!event) throw fail("Audit event not found.", 404, "AUDIT_NOT_FOUND");

  const [sameCorrelation, sameActor, sameModule, prevEv, nextEv] = await Promise.all([
    event.correlationId
      ? AuditLog.find({ organizationId, correlationId: event.correlationId, _id: { $ne: event._id } })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
      : Promise.resolve([]),
    event.actorId?._id
      ? AuditLog.find({ organizationId, actorId: event.actorId._id, _id: { $ne: event._id } })
          .sort({ createdAt: -1 })
          .limit(8)
          .lean()
      : Promise.resolve([]),
    AuditLog.find({ organizationId, resourceType: event.resourceType, _id: { $ne: event._id } })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    AuditLog.findOne({ organizationId, createdAt: { $lt: event.createdAt } })
      .sort({ createdAt: -1 })
      .select("_id eventCode")
      .lean(),
    AuditLog.findOne({ organizationId, createdAt: { $gt: event.createdAt } })
      .sort({ createdAt: 1 })
      .select("_id eventCode")
      .lean(),
  ]);

  return {
    event,
    related: {
      sameCorrelation,
      sameActor,
      sameModule,
    },
    navigation: {
      prevId: prevEv?._id || null,
      nextId: nextEv?._id || null,
    },
  };
}

/* ==================== AUD-003: SECURITY ACTIVITY & ANOMALY ALERTS ==================== */

export async function getSecurityActivity(user, query = {}) {
  const { organizationId } = getScope(user);
  const days = Math.min(90, Math.max(7, Number(query.days) || 30));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const filter = { organizationId, createdAt: { $gte: since } };
  if (query.severity && query.severity !== "ALL") filter.severity = query.severity;
  if (query.outcome && query.outcome !== "ALL") filter.outcome = query.outcome;

  const [events, alerts] = await Promise.all([
    AuditLog.find(filter)
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    SecurityAlert.find({ organizationId }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  let failedLogins = 0;
  let privilegeChanges = 0;
  let highRiskEvents = 0;
  const userRiskMap = {};
  const ipRiskMap = {};

  for (const ev of events) {
    const act = String(ev.action || "").toUpperCase();
    if (act.includes("LOGIN") && (ev.outcome === "FAILURE" || ev.outcome === "BLOCKED")) failedLogins++;
    if (ev.category === "ACCESS_CONTROL" || act.includes("ROLE") || act.includes("PERM")) privilegeChanges++;
    if (ev.severity === "HIGH" || ev.severity === "CRITICAL") highRiskEvents++;

    const uKey = ev.actorId?.name || ev.actorName || ev.actorId?.email || "System";
    if (!userRiskMap[uKey]) userRiskMap[uKey] = { user: uKey, events: 0, failures: 0, highRisk: 0, lastAt: ev.createdAt };
    userRiskMap[uKey].events++;
    if (ev.outcome === "FAILURE" || ev.outcome === "BLOCKED") userRiskMap[uKey].failures++;
    if (ev.severity === "HIGH" || ev.severity === "CRITICAL") userRiskMap[uKey].highRisk++;

    if (ev.ipAddress) {
      if (!ipRiskMap[ev.ipAddress]) ipRiskMap[ev.ipAddress] = { ip: ev.ipAddress, events: 0, failures: 0, lastAt: ev.createdAt };
      ipRiskMap[ev.ipAddress].events++;
      if (ev.outcome === "FAILURE" || ev.outcome === "BLOCKED") ipRiskMap[ev.ipAddress].failures++;
    }
  }

  const topRiskUsers = Object.values(userRiskMap)
    .map((u) => ({
      ...u,
      riskScore: Math.min(100, u.failures * 20 + u.highRisk * 15 + Math.min(25, u.events)),
    }))
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 8);

  const topIps = Object.values(ipRiskMap)
    .sort((a, b) => b.failures - a.failures || b.events - a.events)
    .slice(0, 8);

  return {
    kpis: {
      totalSecurityEvents: events.length,
      failedLogins,
      privilegeChanges,
      highRiskEvents,
      openAlerts: alerts.filter((a) => a.status === "OPEN").length,
      investigatingAlerts: alerts.filter((a) => a.status === "INVESTIGATING").length,
      resolvedAlerts: alerts.filter((a) => a.status === "RESOLVED").length,
    },
    events,
    alerts,
    topRiskUsers,
    topIps,
  };
}

export async function createSecurityAlert(body, user, reqMeta = {}) {
  const { organizationId, actorId } = getScope(user);
  const by = actorNameOf(user);
  const count = await SecurityAlert.countDocuments({ organizationId });
  const alertCode = `SEC-${String(count + 1).padStart(4, "0")}`;

  const alert = await SecurityAlert.create({
    organizationId,
    alertCode,
    eventId: isValidId(body.eventId) ? body.eventId : null,
    userName: body.userName || "Unknown",
    ipAddress: body.ipAddress || "",
    alertType: body.alertType || "Suspicious Activity",
    reason: body.reason || "Flagged for security investigation",
    severity: body.severity || "HIGH",
    riskScore: Number(body.riskScore) || 75,
    status: "OPEN",
    notes: body.notes || "",
    createdByName: by,
    updatedByName: by,
  });

  await writeAuditEvent({
    organizationId,
    actorId,
    actorName: by,
    actorEmail: user?.email || "",
    action: "SECURITY_ALERT_CREATED",
    module: "Audit Center",
    resourceType: "SecurityAlert",
    resourceId: String(alert._id),
    severity: "HIGH",
    category: "SECURITY",
    description: `Created security investigation ${alertCode}: ${alert.alertType}`,
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: { alertCode },
  });

  return alert.toObject();
}

export async function updateSecurityAlert(alertId, body, user, reqMeta = {}) {
  const { organizationId, actorId } = getScope(user);
  const by = actorNameOf(user);
  const alert = await SecurityAlert.findOne({ _id: alertId, organizationId });
  if (!alert) throw fail("Security alert not found.", 404, "ALERT_NOT_FOUND");

  const prevStatus = alert.status;
  if (body.status) alert.status = body.status;
  if (body.remediationAction !== undefined) alert.remediationAction = body.remediationAction;
  if (body.notes !== undefined) alert.notes = body.notes;
  alert.updatedByName = by;
  await alert.save();

  await writeAuditEvent({
    organizationId,
    actorId,
    actorName: by,
    actorEmail: user?.email || "",
    action: "SECURITY_ALERT_UPDATED",
    module: "Audit Center",
    resourceType: "SecurityAlert",
    resourceId: String(alert._id),
    severity: "MEDIUM",
    category: "SECURITY",
    description: `Updated ${alert.alertCode}: ${prevStatus} → ${alert.status}${alert.remediationAction ? ` (${alert.remediationAction})` : ""}`,
    previousValue: { status: prevStatus },
    newValue: { status: alert.status, remediationAction: alert.remediationAction },
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: { alertCode: alert.alertCode, status: alert.status },
  });

  return alert.toObject();
}

/* ==================== COMPLIANCE & RETENTION POLICY ==================== */

export async function getRetentionPolicy(user) {
  const { organizationId } = getScope(user);
  let policy = await AuditPolicy.findOne({ organizationId }).lean();
  if (!policy) {
    policy = (await AuditPolicy.create({ organizationId })).toObject();
  }
  const totalImmutableRecords = await AuditLog.countDocuments({ organizationId });
  return { policy, totalImmutableRecords };
}

export async function updateRetentionPolicy(body, user, reqMeta = {}) {
  const { organizationId, actorId } = getScope(user);
  const by = actorNameOf(user);
  const prev = await AuditPolicy.findOne({ organizationId }).lean();

  const updated = await AuditPolicy.findOneAndUpdate(
    { organizationId },
    {
      $set: {
        retentionYears: Number(body.retentionYears) || 5,
        archiveInsteadOfDelete: body.archiveInsteadOfDelete !== false,
        logReadAccess: body.logReadAccess !== false,
        logExports: body.logExports !== false,
        failedLoginThreshold: Number(body.failedLoginThreshold) || 5,
        updatedByName: by,
      },
    },
    { upsert: true, new: true }
  ).lean();

  await writeAuditEvent({
    organizationId,
    actorId,
    actorName: by,
    actorEmail: user?.email || "",
    action: "AUDIT_POLICY_UPDATED",
    module: "Audit Center",
    resourceType: "AuditPolicy",
    resourceId: String(updated._id),
    severity: "MEDIUM",
    category: "SYSTEM",
    description: `Updated retention policy to ${updated.retentionYears} years`,
    previousValue: prev ? { retentionYears: prev.retentionYears, failedLoginThreshold: prev.failedLoginThreshold } : null,
    newValue: { retentionYears: updated.retentionYears, failedLoginThreshold: updated.failedLoginThreshold },
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
  });

  return updated;
}

export async function recordAuditExport(body, user, reqMeta = {}) {
  const { organizationId, actorId } = getScope(user);
  const by = actorNameOf(user);
  return writeAuditEvent({
    organizationId,
    actorId,
    actorName: by,
    actorEmail: user?.email || "",
    action: "AUDIT_LOG_EXPORTED",
    module: "Audit Center",
    resourceType: "AuditLog",
    severity: "MEDIUM",
    category: "EXPORT",
    description: `Exported ${Number(body.rowCount) || 0} audit record(s) in ${body.format || "CSV"} format`,
    ipAddress: reqMeta.ipAddress || null,
    userAgent: reqMeta.userAgent || null,
    metadata: { format: body.format || "CSV", rowCount: Number(body.rowCount) || 0 },
  });
}
