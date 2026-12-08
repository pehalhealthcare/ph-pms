import mongoose from "mongoose";

const { Schema } = mongoose;

const auditEntrySchema = new Schema(
  {
    action: { type: String, required: true, trim: true },
    byName: { type: String, trim: true, default: "System" },
    details: { type: String, trim: true, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const checklistItemSchema = new Schema(
  {
    item: { type: String, required: true, trim: true, maxlength: 240 },
    completed: { type: Boolean, default: false },
    completedBy: { type: String, trim: true, default: "" },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const releaseDeploymentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    releaseCode: { type: String, required: true, trim: true, uppercase: true, index: true },
    version: { type: String, required: true, trim: true, maxlength: 60 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    projectName: { type: String, trim: true, default: "" },
    sprintId: { type: Schema.Types.ObjectId, ref: "Sprint", default: null },
    sprintName: { type: String, trim: true, default: "" },
    environment: {
      type: String,
      enum: ["DEV", "QA", "UAT", "STAGING", "PRODUCTION"],
      default: "STAGING",
      index: true,
    },
    deploymentType: {
      type: String,
      enum: ["MAJOR", "MINOR", "PATCH", "HOTFIX", "ROLLBACK"],
      default: "MINOR",
    },
    status: {
      type: String,
      enum: ["PLANNED", "READY_FOR_QA", "APPROVED", "IN_PROGRESS", "DEPLOYED", "ROLLED_BACK", "FAILED", "CANCELLED"],
      default: "PLANNED",
      index: true,
    },
    branchName: { type: String, trim: true, default: "main" },
    commitSha: { type: String, trim: true, default: "" },
    buildNumber: { type: String, trim: true, default: "" },
    plannedDate: { type: String, trim: true, default: "" }, // YYYY-MM-DD
    deployedAt: { type: Date, default: null },
    releaseManagerName: { type: String, trim: true, default: "" },
    approvedByName: { type: String, trim: true, default: "" },
    downtimeMinutes: { type: Number, default: 0, min: 0 },
    changeSummary: { type: String, trim: true, default: "", maxlength: 2000 },
    rollbackPlan: { type: String, trim: true, default: "", maxlength: 1500 },
    checklist: { type: [checklistItemSchema], default: [] },
    healthCheckStatus: {
      type: String,
      enum: ["PENDING", "PASSED", "DEGRADED", "FAILED"],
      default: "PENDING",
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

releaseDeploymentSchema.index({ organizationId: 1, releaseCode: 1 }, { unique: true });

const environmentStatusSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    envKey: {
      type: String,
      enum: ["DEV", "QA", "UAT", "STAGING", "PRODUCTION"],
      required: true,
    },
    name: { type: String, required: true, trim: true },
    url: { type: String, trim: true, default: "" },
    currentVersion: { type: String, trim: true, default: "v1.0.0" },
    lastReleaseCode: { type: String, trim: true, default: "" },
    lastDeployedAt: { type: Date, default: null },
    lastDeployedBy: { type: String, trim: true, default: "" },
    health: {
      type: String,
      enum: ["HEALTHY", "DEGRADED", "MAINTENANCE", "DOWN"],
      default: "HEALTHY",
    },
    uptimePct: { type: Number, default: 99.9, min: 0, max: 100 },
    autoDeployEnabled: { type: Boolean, default: false },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true, versionKey: false }
);

environmentStatusSchema.index({ organizationId: 1, envKey: 1 }, { unique: true });

export const ReleaseDeployment =
  mongoose.models.ReleaseDeployment ||
  mongoose.model("ReleaseDeployment", releaseDeploymentSchema);

export const EnvironmentStatus =
  mongoose.models.EnvironmentStatus ||
  mongoose.model("EnvironmentStatus", environmentStatusSchema);
