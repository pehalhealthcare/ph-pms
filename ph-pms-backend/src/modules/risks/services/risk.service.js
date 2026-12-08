import mongoose from "mongoose";
import { Risk } from "../models/risk.model.js";
import { Issue } from "../../issues/models/issue.model.js";
import { Project } from "../../projects/models/project.model.js";

function toObjectId(id) {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) return null;
  return new mongoose.Types.ObjectId(String(id));
}

function actorName(user) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.name ||
    user?.email ||
    "PM"
  );
}

export async function listRisks(organizationId, query = {}) {
  const orgId = toObjectId(organizationId);
  const filter = {
    $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }],
  };

  if (query.projectId && query.projectId !== "ALL") {
    const pid = toObjectId(query.projectId);
    if (pid) filter.projectId = pid;
  }
  if (query.status && query.status !== "ALL") filter.status = String(query.status).toUpperCase();
  if (query.category && query.category !== "ALL") filter.category = String(query.category).toUpperCase();
  if (query.severityLevel && query.severityLevel !== "ALL") {
    filter.severityLevel = String(query.severityLevel).toUpperCase();
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$and = [
      {
        $or: [
          { title: rx },
          { riskCode: rx },
          { description: rx },
          { ownerName: rx },
          { projectName: rx },
        ],
      },
    ];
  }

  const [items, allOrgRisks, projects] = await Promise.all([
    Risk.find(filter)
      .populate("projectId", "projectCode projectName")
      .sort({ score: -1, createdAt: -1 })
      .lean(),
    Risk.find({ $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] }).lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName")
      .sort({ projectName: 1 })
      .lean(),
  ]);

  const active = allOrgRisks.filter((r) => r.status !== "CLOSED");
  const matrix = {};
  for (let p = 1; p <= 5; p++) {
    for (let i = 1; i <= 5; i++) {
      matrix[`${p}x${i}`] = 0;
    }
  }
  for (const r of active) {
    const k = `${r.probability || 3}x${r.impact || 3}`;
    if (matrix[k] !== undefined) matrix[k] += 1;
  }

  const avgScore = active.length
    ? Math.round((active.reduce((s, r) => s + Number(r.score || 0), 0) / active.length) * 10) / 10
    : 0;

  return {
    items,
    projects,
    matrix,
    summary: {
      total: allOrgRisks.length,
      active: active.length,
      critical: active.filter((r) => r.severityLevel === "CRITICAL").length,
      high: active.filter((r) => r.severityLevel === "HIGH").length,
      mitigating: active.filter((r) => r.status === "MITIGATING").length,
      realized: allOrgRisks.filter((r) => r.status === "REALIZED").length,
      closed: allOrgRisks.filter((r) => r.status === "CLOSED").length,
      avgScore,
    },
  };
}

export async function getRiskById(organizationId, id) {
  const orgId = toObjectId(organizationId);
  const rid = toObjectId(id);
  const risk = await Risk.findOne({ _id: rid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] })
    .populate("projectId", "projectCode projectName")
    .lean();
  if (!risk) {
    const err = new Error("Risk not found");
    err.statusCode = 404;
    throw err;
  }
  return risk;
}

export async function createRisk(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  if (!payload?.title || !String(payload.title).trim()) {
    const err = new Error("Risk title is required");
    err.statusCode = 400;
    throw err;
  }

  const projectId = toObjectId(payload.projectId);
  let projectName = String(payload.projectName || "").trim();
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select("projectName").lean();
    if (p) projectName = p.projectName;
  }

  const count = await Risk.countDocuments({ organizationId: orgId });
  const riskCode =
    String(payload.riskCode || "").trim().toUpperCase() ||
    `RSK-${String(count + 1).padStart(3, "0")}`;

  const doc = await Risk.create({
    organizationId: orgId,
    riskCode,
    projectId,
    projectName,
    title: String(payload.title).trim(),
    description: String(payload.description || "").trim(),
    category: payload.category || "TECHNICAL",
    probability: Number(payload.probability || 3),
    impact: Number(payload.impact || 3),
    responseStrategy: payload.responseStrategy || "MITIGATE",
    responsePlan: String(payload.responsePlan || "").trim(),
    contingencyPlan: String(payload.contingencyPlan || "").trim(),
    ownerId: toObjectId(payload.ownerId),
    ownerName: String(payload.ownerName || actorName(user)).trim(),
    targetReviewDate: payload.targetReviewDate ? new Date(payload.targetReviewDate) : null,
    status: payload.status || "IDENTIFIED",
    createdBy: user?._id || null,
    auditLog: [
      {
        action: "RISK_IDENTIFIED",
        byName: actorName(user),
        details: `Created ${riskCode} (P${payload.probability || 3} × I${payload.impact || 3})`,
      },
    ],
  });

  return Risk.findById(doc._id).populate("projectId", "projectCode projectName").lean();
}

export async function updateRisk(organizationId, id, payload, user) {
  const orgId = toObjectId(organizationId);
  const rid = toObjectId(id);
  const risk = await Risk.findOne({ _id: rid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] });
  if (!risk) {
    const err = new Error("Risk not found");
    err.statusCode = 404;
    throw err;
  }

  const fields = [
    "title",
    "description",
    "category",
    "probability",
    "impact",
    "responseStrategy",
    "responsePlan",
    "contingencyPlan",
    "ownerName",
    "status",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) risk[f] = payload[f];
  }
  if (payload.projectId !== undefined) {
    const pid = toObjectId(payload.projectId);
    risk.projectId = pid;
    if (pid) {
      const p = await Project.findById(pid).select("projectName").lean();
      risk.projectName = p?.projectName || "";
    }
  }
  if (payload.targetReviewDate !== undefined) {
    risk.targetReviewDate = payload.targetReviewDate ? new Date(payload.targetReviewDate) : null;
  }
  if (!risk.organizationId) risk.organizationId = orgId;

  risk.auditLog.unshift({
    action: "RISK_UPDATED",
    byName: actorName(user),
    details: `Status: ${risk.status} | P${risk.probability}×I${risk.impact}`,
  });
  await risk.save();
  return Risk.findById(risk._id).populate("projectId", "projectCode projectName").lean();
}

export async function escalateRiskToIssue(organizationId, id, user) {
  const orgId = toObjectId(organizationId);
  const rid = toObjectId(id);
  const risk = await Risk.findOne({ _id: rid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] });
  if (!risk) {
    const err = new Error("Risk not found");
    err.statusCode = 404;
    throw err;
  }

  const issueCount = await Issue.countDocuments({ organizationId: orgId });
  const issueCode = `ISS-${String(issueCount + 1).padStart(3, "0")}`;

  const issue = await Issue.create({
    organizationId: orgId,
    issueCode,
    projectId: risk.projectId,
    projectName: risk.projectName,
    linkedRiskId: risk._id,
    title: `[Escalated ${risk.riskCode || "Risk"}] ${risk.title}`,
    description: risk.description || risk.responsePlan || "Escalated from active Risk Register.",
    category: "BLOCKER",
    priority: risk.severityLevel === "CRITICAL" ? "CRITICAL" : "HIGH",
    severity: risk.severityLevel || "HIGH",
    status: "ESCALATED",
    ownerId: risk.ownerId,
    ownerName: risk.ownerName || actorName(user),
    reportedByName: actorName(user),
    dueDate: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    createdBy: user?._id || null,
    auditLog: [
      {
        action: "ESCALATED_FROM_RISK",
        byName: actorName(user),
        details: `Created from Risk ${risk.riskCode || risk._id}`,
      },
    ],
  });

  risk.status = "REALIZED";
  risk.escalatedToIssueId = issue._id;
  risk.auditLog.unshift({
    action: "ESCALATED_TO_ISSUE",
    byName: actorName(user),
    details: `Risk realized & escalated to Issue ${issueCode}`,
  });
  await risk.save();

  return { risk: risk.toObject(), issue: issue.toObject() };
}

export async function deleteRisk(organizationId, id) {
  const orgId = toObjectId(organizationId);
  const rid = toObjectId(id);
  const deleted = await Risk.findOneAndDelete({
    _id: rid,
    $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }],
  }).lean();
  if (!deleted) {
    const err = new Error("Risk not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(rid) };
}
