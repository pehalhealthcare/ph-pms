import mongoose from "mongoose";
import {
  Notification,
  NotificationPreference,
  NotificationTemplate,
} from "../models/notification.model.js";
import { Project } from "../../projects/models/project.model.js";
import { pagination } from "../../../utils/pagination.js";

function fail(message, statusCode = 400) {
  const e = new Error(message);
  e.statusCode = statusCode;
  return e;
}

function isValidId(v) {
  return Boolean(v && mongoose.Types.ObjectId.isValid(String(v)));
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
  if (!userId || !isValidId(userId)) throw fail("Authentication required", 401);
  if (!organizationId || !isValidId(organizationId)) throw fail("Organization required", 403);
  return { userId, organizationId };
}

const DEFAULT_EVENT_MATRIX = {
  APPROVAL: { inApp: true, email: true, whatsapp: true, sms: false },
  TASK: { inApp: true, email: true, whatsapp: false, sms: false },
  MENTION: { inApp: true, email: true, whatsapp: false, sms: false },
  DOCUMENT: { inApp: true, email: true, whatsapp: false, sms: false },
  TIMESHEET: { inApp: true, email: true, whatsapp: false, sms: false },
  PROJECT: { inApp: true, email: true, whatsapp: false, sms: false },
  QA: { inApp: true, email: true, whatsapp: false, sms: false },
  SYSTEM: { inApp: true, email: true, whatsapp: false, sms: true },
};

const DEFAULT_TEMPLATES = [
  {
    templateCode: "TPL-001",
    name: "Approval Request",
    module: "Approval",
    category: "Approval Workflow",
    description: "Sent to approvers when a BRD, Timesheet, or Override requires sign-off.",
    channels: ["IN_APP", "EMAIL", "WHATSAPP"],
    inAppTitle: "Approval Required: {{entity_name}}",
    inAppMessage: "{{requester_name}} submitted {{entity_type}} ({{entity_id}}) for your approval.",
    inAppDeepLink: "/approvals",
    inAppPriority: "HIGH",
    emailSubject: "Approval Required - {{entity_name}} ({{entity_id}})",
    emailBody: "Hello {{approver_name}},\n\nA new {{entity_type}} ({{entity_id}}) requires your approval.\nSubmitted by: {{requester_name}}\nDate: {{submission_date}}\n\nReview here: {{action_url}}",
    whatsappHeader: "Approval Required",
    whatsappBody: "Hi {{approver_name}}, {{entity_type}} {{entity_id}} ({{entity_name}}) awaits your approval. Review: {{action_url}}",
    smsBody: "Approval Req: {{entity_id}} by {{requester_name}}. Review at {{action_url}}",
    variables: ["{{entity_name}}", "{{entity_id}}", "{{entity_type}}", "{{requester_name}}", "{{approver_name}}", "{{submission_date}}", "{{action_url}}"],
  },
  {
    templateCode: "TPL-002",
    name: "Task Assigned",
    module: "Task",
    category: "Task Management",
    description: "Notifies team member when a sprint task is assigned.",
    channels: ["IN_APP", "EMAIL"],
    inAppTitle: "New Task Assigned: {{entity_name}}",
    inAppMessage: "{{requester_name}} assigned task {{entity_id}} to you.",
    inAppDeepLink: "/tasks",
    inAppPriority: "MEDIUM",
    emailSubject: "Task Assigned - {{entity_id}}: {{entity_name}}",
    emailBody: "Hi {{approver_name}},\n\nYou have been assigned task {{entity_id}} - {{entity_name}}.\nOpen task: {{action_url}}",
    whatsappHeader: "Task Assigned",
    whatsappBody: "New task {{entity_id}}: {{entity_name}} assigned to you.",
    smsBody: "Task {{entity_id}} assigned to you.",
    variables: ["{{entity_name}}", "{{entity_id}}", "{{requester_name}}", "{{approver_name}}", "{{action_url}}"],
  },
  {
    templateCode: "TPL-003",
    name: "Timesheet Submitted",
    module: "Timesheet",
    category: "Time Tracking",
    description: "Notifies manager when a weekly timesheet is submitted for review.",
    channels: ["IN_APP", "EMAIL"],
    inAppTitle: "Timesheet Submitted ({{entity_id}})",
    inAppMessage: "{{requester_name}} submitted weekly timesheet for approval.",
    inAppDeepLink: "/timesheets/approvals",
    inAppPriority: "MEDIUM",
    emailSubject: "Timesheet Approval Needed - {{requester_name}}",
    emailBody: "Hello {{approver_name}},\n\n{{requester_name}} submitted timesheet {{entity_id}}.\nApprove at: {{action_url}}",
    whatsappHeader: "Timesheet Submitted",
    whatsappBody: "{{requester_name}} submitted timesheet {{entity_id}} for review.",
    smsBody: "Timesheet {{entity_id}} submitted by {{requester_name}}.",
    variables: ["{{entity_id}}", "{{requester_name}}", "{{approver_name}}", "{{action_url}}"],
  },
  {
    templateCode: "TPL-004",
    name: "Critical Bug Reported",
    module: "QA & Bugs",
    category: "Quality Assurance",
    description: "Alerts QA Lead & Developers when a Critical defect is filed.",
    channels: ["IN_APP", "EMAIL", "WHATSAPP", "SMS"],
    inAppTitle: "Critical Defect: {{entity_id}}",
    inAppMessage: "{{entity_name}} reported by {{requester_name}} requires immediate triage.",
    inAppDeepLink: "/qa/bugs",
    inAppPriority: "URGENT",
    emailSubject: "[CRITICAL BUG] {{entity_id}} - {{entity_name}}",
    emailBody: "Critical defect {{entity_id}} ({{entity_name}}) reported by {{requester_name}}.\nInspect immediately: {{action_url}}",
    whatsappHeader: "Critical Bug Alert",
    whatsappBody: "CRITICAL: {{entity_id}} - {{entity_name}} logged by {{requester_name}}.",
    smsBody: "CRITICAL BUG {{entity_id}}: {{entity_name}}",
    variables: ["{{entity_id}}", "{{entity_name}}", "{{requester_name}}", "{{action_url}}"],
  },
  {
    templateCode: "TPL-005",
    name: "Document Published",
    module: "Document",
    category: "Document Governance",
    description: "Notifies stakeholders when a controlled document is published.",
    channels: ["IN_APP", "EMAIL"],
    inAppTitle: "Document Published: {{entity_name}}",
    inAppMessage: "{{entity_id}} has been approved and published to the repository.",
    inAppDeepLink: "/documents",
    inAppPriority: "LOW",
    emailSubject: "Document Published - {{entity_name}} ({{entity_id}})",
    emailBody: "Hello,\n\nDocument {{entity_name}} ({{entity_id}}) is now published.\nView: {{action_url}}",
    whatsappHeader: "Document Published",
    whatsappBody: "Document {{entity_id}} ({{entity_name}}) has been published.",
    smsBody: "Doc {{entity_id}} published.",
    variables: ["{{entity_id}}", "{{entity_name}}", "{{action_url}}"],
  },
];

/* ==================== SUMMARY & LIST ==================== */

export async function getSummary(user) {
  const { organizationId } = scope(user);
  const items = await Notification.find({ organizationId, archivedAt: null })
    .select("type priority actionRequired actionStatus readAt createdAt")
    .lean();

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const byType = {};
  let unread = 0;
  let highPriority = 0;
  let actionRequired = 0;
  let todayCount = 0;
  let monthCount = 0;

  for (const n of items) {
    const t = n.type || "SYSTEM";
    byType[t] = (byType[t] || 0) + 1;
    if (!n.readAt) unread++;
    if (["HIGH", "URGENT"].includes(String(n.priority || "").toUpperCase())) highPriority++;
    if (n.actionRequired && n.actionStatus === "PENDING") actionRequired++;
    if (n.createdAt && new Date(n.createdAt) >= startOfToday) todayCount++;
    if (n.createdAt && new Date(n.createdAt) >= startOfMonth) monthCount++;
  }

  return {
    total: items.length,
    unread,
    highPriority,
    actionRequired,
    todayCount,
    monthCount,
    byType,
  };
}

export async function list(filters = {}, q = {}, user = null) {
  const { page, limit, skip } = pagination(q);
  const query = { archivedAt: null };
  if (user?.organizationId && isValidId(user.organizationId)) {
    query.organizationId = user.organizationId;
  } else if (isValidId(filters.organizationId)) {
    query.organizationId = filters.organizationId;
  }

  if (filters.tab === "UNREAD") query.readAt = null;
  else if (filters.tab === "ACTION_REQUIRED") {
    query.actionRequired = true;
    query.actionStatus = "PENDING";
  } else if (filters.tab && filters.tab !== "ALL") {
    query.type = String(filters.tab).toUpperCase();
  }

  if (filters.type && filters.type !== "ALL") query.type = String(filters.type).toUpperCase();
  if (filters.priority && filters.priority !== "ALL") query.priority = String(filters.priority).toUpperCase();
  if (isValidId(filters.projectId)) query.projectId = filters.projectId;
  if (filters.status === "UNREAD") query.readAt = null;
  if (filters.status === "READ") query.readAt = { $ne: null };

  if (filters.search) {
    const esc = String(filters.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { title: { $regex: esc, $options: "i" } },
      { message: { $regex: esc, $options: "i" } },
      { notifCode: { $regex: esc, $options: "i" } },
      { projectName: { $regex: esc, $options: "i" } },
      { senderName: { $regex: esc, $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(query),
  ]);

  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function get(id, user) {
  const { organizationId } = scope(user);
  const item = await Notification.findOne({ _id: id, organizationId, archivedAt: null }).lean();
  if (!item) throw fail("Notification not found", 404);
  return item;
}

export async function create(data, user) {
  const { organizationId, userId } = scope(user);
  const by = actorName(user);
  const count = await Notification.countDocuments({ organizationId });
  const notifCode = data.notifCode || `NOT-${String(count + 1).padStart(4, "0")}`;

  let projectName = data.projectName || "";
  const projectId = isValidId(data.projectId) ? data.projectId : null;
  if (projectId && !projectName) {
    const p = await Project.findById(projectId).select("projectName name").lean();
    if (p) projectName = p.projectName || p.name || "";
  }

  const pref = await NotificationPreference.findOne({ organizationId, userId }).lean();
  const channels = pref?.channels || { inApp: true, email: true, whatsapp: false, push: true, sms: false };
  const deliveryAudit = [
    { channel: "IN_APP", status: channels.inApp !== false ? "DELIVERED" : "SKIPPED", provider: "PMS Engine" },
    { channel: "EMAIL", status: channels.email ? "DELIVERED" : "SKIPPED", provider: "SMTP / SendGrid" },
    { channel: "WHATSAPP", status: channels.whatsapp ? "DELIVERED" : "SKIPPED", provider: "Meta Cloud API" },
    { channel: "PUSH", status: channels.push ? "DELIVERED" : "SKIPPED", provider: "Web / FCM" },
  ];
  const channelsDelivered = deliveryAudit.filter((d) => d.status === "DELIVERED").map((d) => d.channel);

  const actionRequired = Boolean(data.actionRequired);
  const created = await Notification.create({
    organizationId,
    userId: isValidId(data.userId) ? data.userId : userId,
    projectId,
    projectName,
    notifCode,
    type: String(data.type || "SYSTEM").toUpperCase(),
    source: data.source || "PMS Notification Engine",
    senderName: data.senderName || by,
    title: String(data.title || "Notification").trim(),
    message: String(data.message || "").trim(),
    priority: String(data.priority || "MEDIUM").toUpperCase(),
    actionRequired,
    actionStatus: actionRequired ? "PENDING" : "NONE",
    relatedEntityType: data.relatedEntityType || "",
    relatedEntityCode: data.relatedEntityCode || "",
    deepLink: data.deepLink || "",
    channelsDelivered,
    deliveryAudit,
    activityLog: [
      { action: "CREATED", byName: by, details: `Dispatched via ${channelsDelivered.join(", ") || "IN_APP"}` },
    ],
    createdBy: userId,
  });

  return created.toObject();
}

export async function update(id, data, user) {
  const { organizationId } = scope(user);
  const item = await Notification.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    { $set: data },
    { new: true }
  ).lean();
  if (!item) throw fail("Notification not found", 404);
  return item;
}

export async function markRead(id, isRead, user) {
  const { organizationId } = scope(user);
  const item = await Notification.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    { $set: { readAt: isRead ? new Date() : null } },
    { new: true }
  ).lean();
  if (!item) throw fail("Notification not found", 404);
  return item;
}

export async function markAllRead(user) {
  const { organizationId } = scope(user);
  const res = await Notification.updateMany(
    { organizationId, archivedAt: null, readAt: null },
    { $set: { readAt: new Date() } }
  );
  return { modifiedCount: res.modifiedCount || 0 };
}

export async function performAction(id, action, comments, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  const doc = await Notification.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Notification not found", 404);

  const act = String(action || "").toUpperCase();
  const statusMap = {
    APPROVE: "APPROVED",
    REJECT: "REJECTED",
    REQUEST_CHANGES: "CHANGES_REQUESTED",
    COMPLETE: "COMPLETED",
    ACKNOWLEDGE: "COMPLETED",
  };
  if (!statusMap[act]) throw fail("Invalid notification action", 400);

  doc.actionStatus = statusMap[act];
  doc.readAt = doc.readAt || new Date();
  if (comments && comments.trim()) {
    doc.comments.push({ text: comments.trim(), byName: by });
  }
  doc.activityLog.push({
    action: `ACTION_${act}`,
    byName: by,
    details: `${act.replace(/_/g, " ")}${comments ? ` — ${comments}` : ""}`,
  });

  await doc.save();
  return doc.toObject();
}

export async function addComment(id, text, user) {
  const { organizationId } = scope(user);
  const by = actorName(user);
  if (!String(text || "").trim()) throw fail("Comment text is required", 400);

  const doc = await Notification.findOne({ _id: id, organizationId, archivedAt: null });
  if (!doc) throw fail("Notification not found", 404);

  doc.comments.push({ text: text.trim(), byName: by });
  doc.activityLog.push({ action: "COMMENTED", byName: by, details: text.trim().slice(0, 120) });
  await doc.save();
  return doc.toObject();
}

export async function remove(id, user) {
  const { organizationId } = scope(user);
  const item = await Notification.findOneAndUpdate(
    { _id: id, organizationId, archivedAt: null },
    { $set: { archivedAt: new Date() } },
    { new: true }
  ).lean();
  if (!item) throw fail("Notification not found", 404);
  return item;
}

/* ==================== PREFERENCES (NOT-003) ==================== */

export async function getPreferences(user) {
  const { organizationId, userId } = scope(user);
  let pref = await NotificationPreference.findOne({ organizationId, userId }).lean();
  if (!pref) {
    pref = (
      await NotificationPreference.create({
        organizationId,
        userId,
        eventMatrix: DEFAULT_EVENT_MATRIX,
      })
    ).toObject();
  }
  return pref;
}

export async function updatePreferences(body, user) {
  const { organizationId, userId } = scope(user);
  const patch = {};
  if (body.channels) patch.channels = body.channels;
  if (body.eventMatrix) patch.eventMatrix = body.eventMatrix;
  if (body.quietHours) patch.quietHours = body.quietHours;
  if (body.delivery) patch.delivery = body.delivery;

  return NotificationPreference.findOneAndUpdate(
    { organizationId, userId },
    { $set: patch },
    { upsert: true, new: true }
  ).lean();
}

export async function sendTestNotification(body, user) {
  const type = String(body.type || "APPROVAL").toUpperCase();
  const created = await create(
    {
      type,
      title: body.title || `Test ${type} Notification`,
      message:
        body.message ||
        `This is a live test notification dispatched from Notification Preference Center to verify your enabled channels.`,
      priority: type === "QA" ? "HIGH" : "MEDIUM",
      actionRequired: type === "APPROVAL",
      deepLink: "/notifications/preferences",
      source: "Preference Center Test",
    },
    user
  );
  return { notification: created, deliveryAudit: created.deliveryAudit };
}

/* ==================== TEMPLATES (NOT-004) ==================== */

export async function listTemplates(user, query = {}) {
  const { organizationId } = scope(user);
  const existingCount = await NotificationTemplate.countDocuments({ organizationId });
  if (existingCount === 0) {
    await NotificationTemplate.insertMany(
      DEFAULT_TEMPLATES.map((t) => ({ ...t, organizationId }))
    );
  }

  const filter = { organizationId };
  if (query.module && query.module !== "ALL") filter.module = query.module;
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.search) {
    const esc = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: esc, $options: "i" } },
      { templateCode: { $regex: esc, $options: "i" } },
      { module: { $regex: esc, $options: "i" } },
    ];
  }

  return NotificationTemplate.find(filter).sort({ templateCode: 1, createdAt: -1 }).lean();
}

export async function createTemplate(body, user) {
  const { organizationId } = scope(user);
  const count = await NotificationTemplate.countDocuments({ organizationId });
  const templateCode = body.templateCode || `TPL-${String(count + 1).padStart(3, "0")}`;
  return NotificationTemplate.create({
    ...body,
    organizationId,
    templateCode,
    updatedByName: actorName(user),
  });
}

export async function updateTemplate(templateId, body, user) {
  const { organizationId } = scope(user);
  const patch = { ...body, updatedByName: actorName(user) };
  delete patch._id;
  delete patch.organizationId;
  const tpl = await NotificationTemplate.findOneAndUpdate(
    { _id: templateId, organizationId },
    { $set: patch },
    { new: true }
  ).lean();
  if (!tpl) throw fail("Template not found", 404);
  return tpl;
}

export async function deleteTemplate(templateId, user) {
  const { organizationId } = scope(user);
  const tpl = await NotificationTemplate.findOneAndDelete({ _id: templateId, organizationId }).lean();
  if (!tpl) throw fail("Template not found", 404);
  return tpl;
}
