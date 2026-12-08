import mongoose from "mongoose";

const { Schema } = mongoose;

const auditSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
      index: true,
    },
    eventCode: { type: String, trim: true, default: "", immutable: true, index: true },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      immutable: true,
    },
    actorName: { type: String, trim: true, default: "", immutable: true },
    actorEmail: { type: String, trim: true, default: "", immutable: true },
    actorRole: { type: String, trim: true, default: "", immutable: true },
    action: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 80,
      immutable: true,
    },
    module: { type: String, trim: true, default: "System", immutable: true, index: true },
    resourceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      immutable: true,
    },
    resourceId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
      immutable: true,
    },
    outcome: {
      type: String,
      enum: ["SUCCESS", "FAILURE", "WARNING", "BLOCKED"],
      default: "SUCCESS",
      immutable: true,
    },
    severity: {
      type: String,
      enum: ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"],
      default: "INFO",
      immutable: true,
      index: true,
    },
    category: {
      type: String,
      enum: ["ACCESS_CONTROL", "DATA_CHANGE", "SECURITY", "APPROVAL", "EXPORT", "SYSTEM"],
      default: "SYSTEM",
      immutable: true,
      index: true,
    },
    source: { type: String, trim: true, default: "PMS_WEB", immutable: true },
    description: { type: String, trim: true, maxlength: 1000, default: "", immutable: true },
    previousValue: { type: Schema.Types.Mixed, default: null, immutable: true },
    newValue: { type: Schema.Types.Mixed, default: null, immutable: true },
    requestId: { type: String, maxlength: 100, default: null, immutable: true },
    correlationId: { type: String, maxlength: 100, default: null, immutable: true, index: true },
    sessionId: { type: String, maxlength: 120, default: null, immutable: true },
    ipAddress: { type: String, maxlength: 64, default: null, immutable: true },
    userAgent: { type: String, maxlength: 500, default: null, immutable: true },
    recordHash: { type: String, maxlength: 128, default: "", immutable: true },
    metadata: {
      type: Schema.Types.Mixed,
      default: () => ({}),
      immutable: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditSchema.index({ organizationId: 1, createdAt: -1 });
auditSchema.index({ organizationId: 1, action: 1, createdAt: -1 });
auditSchema.index({ organizationId: 1, actorId: 1, createdAt: -1 });
auditSchema.index({ organizationId: 1, module: 1, createdAt: -1 });

function rejectMutation() {
  throw new Error("Audit log entries are append-only and cannot be modified or deleted.");
}

auditSchema.pre("save", function auditSaveGuard(next) {
  if (!this.isNew) return next(new Error("Audit log entries are append-only."));
  return next();
});

for (const method of [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "findOneAndReplace",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
]) {
  auditSchema.pre(method, function auditMutationGuard() {
    return rejectMutation();
  });
}

const auditPolicySchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
      index: true,
    },
    retentionYears: { type: Number, default: 5, min: 1, max: 20 },
    archiveInsteadOfDelete: { type: Boolean, default: true },
    logReadAccess: { type: Boolean, default: true },
    logExports: { type: Boolean, default: true },
    failedLoginThreshold: { type: Number, default: 5, min: 2, max: 50 },
    updatedByName: { type: String, trim: true, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

const securityAlertSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    alertCode: { type: String, trim: true, default: "" },
    eventId: { type: Schema.Types.ObjectId, ref: "AuditLog", default: null },
    userName: { type: String, trim: true, default: "Unknown" },
    ipAddress: { type: String, trim: true, default: "" },
    alertType: { type: String, trim: true, required: true },
    reason: { type: String, trim: true, default: "" },
    severity: { type: String, enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"], default: "HIGH" },
    riskScore: { type: Number, default: 70, min: 0, max: 100 },
    status: {
      type: String,
      enum: ["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"],
      default: "OPEN",
      index: true,
    },
    remediationAction: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    createdByName: { type: String, trim: true, default: "System" },
    updatedByName: { type: String, trim: true, default: "" },
  },
  { timestamps: true, versionKey: false }
);

export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditSchema);

export const AuditPolicy =
  mongoose.models.AuditPolicy || mongoose.model("AuditPolicy", auditPolicySchema);

export const SecurityAlert =
  mongoose.models.SecurityAlert || mongoose.model("SecurityAlert", securityAlertSchema);
