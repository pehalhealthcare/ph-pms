import mongoose from "mongoose";
import { Issue } from "../models/issue.model.js";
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

export async function listIssues(organizationId, query = {}) {
  const orgId = toObjectId(organizationId);
  const now = new Date();
  const filter = {
    $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }],
  };

  if (query.projectId && query.projectId !== "ALL") {
    const pid = toObjectId(query.projectId);
    if (pid) filter.projectId = pid;
  }
  if (query.status && query.status !== "ALL") filter.status = String(query.status).toUpperCase();
  if (query.priority && query.priority !== "ALL") filter.priority = String(query.priority).toUpperCase();
  if (query.category && query.category !== "ALL") filter.category = String(query.category).toUpperCase();
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$and = [
      {
        $or: [
          { title: rx },
          { issueCode: rx },
          { description: rx },
          { ownerName: rx },
          { projectName: rx },
        ],
      },
    ];
  }

  const [rawItems, allOrgIssues, projects] = await Promise.all([
    Issue.find(filter)
      .populate("projectId", "projectCode projectName")
      .populate("linkedRiskId", "riskCode title")
      .sort({ createdAt: -1 })
      .lean(),
    Issue.find({ $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] }).lean(),
    Project.find({ organizationId: orgId, status: { $ne: "ARCHIVED" } })
      .select("_id projectCode projectName")
      .sort({ projectName: 1 })
      .lean(),
  ]);

  const items = rawItems.map((it) => {
    const isOpen = !["RESOLVED", "CLOSED"].includes(it.status);
    const isOverdue = Boolean(isOpen && it.dueDate && new Date(it.dueDate) < now);
    return { ...it, isOverdue };
  });

  const openList = allOrgIssues.filter((i) => !["RESOLVED", "CLOSED"].includes(i.status));
  const overdueCount = openList.filter((i) => i.dueDate && new Date(i.dueDate) < now).length;

  return {
    items,
    projects,
    summary: {
      total: allOrgIssues.length,
      open: openList.length,
      critical: openList.filter((i) => i.priority === "CRITICAL" || i.severity === "CRITICAL").length,
      escalated: allOrgIssues.filter((i) => i.status === "ESCALATED").length,
      overdue: overdueCount,
      resolved: allOrgIssues.filter((i) => ["RESOLVED", "CLOSED"].includes(i.status)).length,
    },
  };
}

export async function getIssueById(organizationId, id) {
  const orgId = toObjectId(organizationId);
  const iid = toObjectId(id);
  const issue = await Issue.findOne({ _id: iid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] })
    .populate("projectId", "projectCode projectName")
    .populate("linkedRiskId", "riskCode title")
    .lean();
  if (!issue) {
    const err = new Error("Issue not found");
    err.statusCode = 404;
    throw err;
  }
  return issue;
}

export async function createIssue(organizationId, payload, user) {
  const orgId = toObjectId(organizationId);
  if (!payload?.title || !String(payload.title).trim()) {
    const err = new Error("Issue title is required");
    err.statusCode = 400;
    throw err;
  }

  const projectId = toObjectId(payload.projectId);
  let projectName = String(payload.projectName || "").trim();
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select("projectName").lean();
    if (p) projectName = p.projectName;
  }

  const count = await Issue.countDocuments({ organizationId: orgId });
  const issueCode =
    String(payload.issueCode || "").trim().toUpperCase() ||
    `ISS-${String(count + 1).padStart(3, "0")}`;

  const doc = await Issue.create({
    organizationId: orgId,
    issueCode,
    projectId,
    projectName,
    linkedRiskId: toObjectId(payload.linkedRiskId),
    title: String(payload.title).trim(),
    description: String(payload.description || "").trim(),
    category: payload.category || "DELIVERY",
    priority: payload.priority || "MEDIUM",
    severity: payload.severity || payload.priority || "MEDIUM",
    status: payload.status || "OPEN",
    ownerId: toObjectId(payload.ownerId),
    ownerName: String(payload.ownerName || actorName(user)).trim(),
    reportedByName: actorName(user),
    dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    rootCause: String(payload.rootCause || "").trim(),
    resolution: String(payload.resolution || "").trim(),
    createdBy: user?._id || null,
    auditLog: [
      {
        action: "ISSUE_LOGGED",
        byName: actorName(user),
        details: `Created ${issueCode} (${payload.priority || "MEDIUM"})`,
      },
    ],
  });

  return Issue.findById(doc._id).populate("projectId", "projectCode projectName").lean();
}

export async function updateIssue(organizationId, id, payload, user) {
  const orgId = toObjectId(organizationId);
  const iid = toObjectId(id);
  const issue = await Issue.findOne({ _id: iid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] });
  if (!issue) {
    const err = new Error("Issue not found");
    err.statusCode = 404;
    throw err;
  }

  const fields = [
    "title",
    "description",
    "category",
    "priority",
    "severity",
    "status",
    "ownerName",
    "rootCause",
    "resolution",
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) issue[f] = payload[f];
  }
  if (payload.projectId !== undefined) {
    const pid = toObjectId(payload.projectId);
    issue.projectId = pid;
    if (pid) {
      const p = await Project.findById(pid).select("projectName").lean();
      issue.projectName = p?.projectName || "";
    }
  }
  if (payload.dueDate !== undefined) {
    issue.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  }
  if (["RESOLVED", "CLOSED"].includes(issue.status) && !issue.resolvedAt) {
    issue.resolvedAt = new Date();
  }
  if (!issue.organizationId) issue.organizationId = orgId;

  issue.auditLog.unshift({
    action: "ISSUE_UPDATED",
    byName: actorName(user),
    details: `Status: ${issue.status} | Priority: ${issue.priority}`,
  });
  await issue.save();
  return Issue.findById(issue._id).populate("projectId", "projectCode projectName").lean();
}

export async function resolveIssue(organizationId, id, payload, user) {
  const orgId = toObjectId(organizationId);
  const iid = toObjectId(id);
  const issue = await Issue.findOne({ _id: iid, $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }] });
  if (!issue) {
    const err = new Error("Issue not found");
    err.statusCode = 404;
    throw err;
  }

  issue.status = payload?.closeImmediately ? "CLOSED" : "RESOLVED";
  issue.rootCause = String(payload?.rootCause ?? issue.rootCause ?? "").trim();
  issue.resolution = String(payload?.resolution ?? issue.resolution ?? "Resolved").trim();
  issue.resolvedAt = new Date();
  issue.auditLog.unshift({
    action: "ISSUE_RESOLVED",
    byName: actorName(user),
    details: issue.resolution.slice(0, 120),
  });
  await issue.save();
  return Issue.findById(issue._id).populate("projectId", "projectCode projectName").lean();
}

export async function deleteIssue(organizationId, id) {
  const orgId = toObjectId(organizationId);
  const iid = toObjectId(id);
  const deleted = await Issue.findOneAndDelete({
    _id: iid,
    $or: [{ organizationId: orgId }, { organizationId: { $exists: false } }],
  }).lean();
  if (!deleted) {
    const err = new Error("Issue not found");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: String(iid) };
}
