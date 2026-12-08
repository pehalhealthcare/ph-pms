import mongoose from "mongoose";

const { Schema } = mongoose;

const deliveryAuditSchema = new Schema(
  {
    channel: { type: String, trim: true, required: true },
    status: { type: String, enum: ["DELIVERED", "PENDING", "FAILED", "SKIPPED"], default: "DELIVERED" },
    attempts: { type: Number, default: 1 },
    provider: { type: String, trim: true, default: "PMS" },
    sentAt: { type: Date, default: Date.now },
    error: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const commentSchema = new Schema(
  {
    text: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: "User" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const activitySchema = new Schema(
  {
    action: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: "System" },
    details: { type: String, trim: true, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const notificationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    projectName: { type: String, trim: true, default: "" },
    notifCode: { type: String, trim: true, default: "", index: true },
    type: {
      type: String,
      enum: ["APPROVAL", "TASK", "MENTION", "DOCUMENT", "TIMESHEET", "LEAVE", "PROJECT", "QA", "SYSTEM"],
      default: "SYSTEM",
      index: true,
    },
    source: { type: String, trim: true, default: "PMS System" },
    senderName: { type: String, trim: true, default: "PMS System" },
    title: { type: String, required: true, trim: true },
    message: { type: String, default: "", trim: true },
    priority: {
      type: String,
      enum: ["URGENT", "HIGH", "MEDIUM", "LOW"],
      default: "MEDIUM",
      index: true,
    },
    actionRequired: { type: Boolean, default: false, index: true },
    actionStatus: {
      type: String,
      enum: ["NONE", "PENDING", "APPROVED", "REJECTED", "CHANGES_REQUESTED", "COMPLETED"],
      default: "NONE",
    },
    relatedEntityType: { type: String, trim: true, default: "" },
    relatedEntityCode: { type: String, trim: true, default: "" },
    deepLink: { type: String, trim: true, default: "" },
    channelsDelivered: { type: [String], default: ["IN_APP"] },
    deliveryAudit: { type: [deliveryAuditSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    activityLog: { type: [activitySchema], default: [] },
    readAt: { type: Date, default: null, index: true },
    escalationState: { type: String, default: "" },
    archivedAt: { type: Date, default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

notificationSchema.index({ organizationId: 1, createdAt: -1 });

const notificationPreferenceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    channels: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      whatsapp: { type: Boolean, default: false },
      slack: { type: Boolean, default: false },
      sms: { type: Boolean, default: false },
      push: { type: Boolean, default: true },
    },
    eventMatrix: { type: Schema.Types.Mixed, default: {} },
    quietHours: {
      enabled: { type: Boolean, default: false },
      startTime: { type: String, default: "22:00" },
      endTime: { type: String, default: "07:00" },
      days: { type: [String], default: ["Saturday", "Sunday"] },
    },
    delivery: {
      digest: { type: String, enum: ["INSTANT", "HOURLY", "DAILY", "WEEKLY"], default: "INSTANT" },
      groupSimilar: { type: Boolean, default: true },
      desktopAlerts: { type: Boolean, default: true },
      playSound: { type: Boolean, default: false },
      badgeCount: { type: Boolean, default: true },
      dailySummary: { type: Boolean, default: true },
      notifyEscalations: { type: Boolean, default: true },
      includeComments: { type: Boolean, default: true },
    },
  },
  { timestamps: true, versionKey: false }
);

notificationPreferenceSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

const notificationTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    templateCode: { type: String, trim: true, default: "" },
    name: { type: String, required: true, trim: true },
    module: { type: String, trim: true, default: "Approval" },
    category: { type: String, trim: true, default: "Workflow" },
    description: { type: String, trim: true, default: "" },
    channels: { type: [String], default: ["IN_APP", "EMAIL"] },
    language: { type: String, default: "English" },
    status: { type: String, enum: ["ACTIVE", "DRAFT", "INACTIVE"], default: "ACTIVE" },
    inAppTitle: { type: String, default: "" },
    inAppMessage: { type: String, default: "" },
    inAppDeepLink: { type: String, default: "" },
    inAppPriority: { type: String, enum: ["URGENT", "HIGH", "MEDIUM", "LOW"], default: "MEDIUM" },
    emailSubject: { type: String, default: "" },
    emailBody: { type: String, default: "" },
    whatsappHeader: { type: String, default: "" },
    whatsappBody: { type: String, default: "" },
    smsBody: { type: String, default: "" },
    variables: { type: [String], default: [] },
    version: { type: String, default: "v1.0" },
    sentCount: { type: Number, default: 0 },
    deliveredCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    updatedByName: { type: String, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

export const Notification =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema);

export const NotificationPreference =
  mongoose.models.NotificationPreference ||
  mongoose.model("NotificationPreference", notificationPreferenceSchema);

export const NotificationTemplate =
  mongoose.models.NotificationTemplate ||
  mongoose.model("NotificationTemplate", notificationTemplateSchema);
