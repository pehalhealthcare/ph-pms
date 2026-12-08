import mongoose from "mongoose";

const { Schema } = mongoose;

const fieldMappingSchema = new Schema(
  {
    externalField: { type: String, trim: true, required: true },
    pmsField: { type: String, trim: true, required: true },
  },
  { _id: true }
);

const projectMappingSchema = new Schema(
  {
    externalRef: { type: String, trim: true, required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    projectName: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const integrationSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
      index: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, trim: true, default: "Development" },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    connectionName: { type: String, trim: true, default: "" },
    environment: { type: String, enum: ["PRODUCTION", "STAGING", "SANDBOX"], default: "PRODUCTION" },
    authType: { type: String, enum: ["OAUTH2", "API_KEY", "PAT", "WEBHOOK", "BASIC"], default: "API_KEY" },
    enabled: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["CONNECTED", "DEGRADED", "NOT_CONNECTED", "ERROR"],
      default: "NOT_CONNECTED",
    },
    // AES-256-GCM encrypted secrets; never selected by default
    encryptedSecrets: { type: String, select: false, default: null },
    secretRotatedAt: { type: Date, default: null },
    publicConfig: { type: Schema.Types.Mixed, default: () => ({}) },
    syncSettings: {
      autoSync: { type: Boolean, default: true },
      frequency: { type: String, default: "Every 15 Minutes" },
      direction: { type: String, enum: ["ONE_WAY_IN", "ONE_WAY_OUT", "TWO_WAY"], default: "TWO_WAY" },
      entities: { type: [String], default: [] },
      webhookUrl: { type: String, default: "" },
    },
    fieldMappings: { type: [fieldMappingSchema], default: [] },
    projectMappings: { type: [projectMappingSchema], default: [] },
    uptimePct: { type: Number, default: 100 },
    avgResponseMs: { type: Number, default: 0 },
    lastSyncAt: { type: Date, default: null },
    lastCheckedAt: { type: Date, default: null },
    lastErrorCode: { type: String, default: null, maxlength: 80 },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedByName: { type: String, trim: true, default: "" },
  },
  { timestamps: true, versionKey: false }
);

integrationSchema.index({ organizationId: 1, key: 1 }, { unique: true });
integrationSchema.index({ organizationId: 1, status: 1 });

const integrationSyncRunSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    syncCode: { type: String, trim: true, default: "" },
    integrationKey: { type: String, trim: true, required: true, index: true },
    integrationName: { type: String, trim: true, default: "" },
    eventType: { type: String, trim: true, default: "Manual Sync" },
    entity: { type: String, trim: true, default: "Records" },
    recordsTotal: { type: Number, default: 0 },
    recordsSuccess: { type: Number, default: 0 },
    recordsFailed: { type: Number, default: 0 },
    recordsSkipped: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    status: { type: String, enum: ["SUCCESS", "PARTIAL", "FAILED"], default: "SUCCESS", index: true },
    triggeredBy: { type: String, trim: true, default: "Admin" },
    message: { type: String, trim: true, default: "" },
    errorCode: { type: String, trim: true, default: "" },
    errorPayload: { type: Schema.Types.Mixed, default: null },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false }
);

integrationSyncRunSchema.index({ organizationId: 1, startedAt: -1 });

const integrationLogSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    requestId: { type: String, trim: true, default: "" },
    correlationId: { type: String, trim: true, default: "" },
    integrationKey: { type: String, trim: true, required: true, index: true },
    integrationName: { type: String, trim: true, default: "" },
    operation: { type: String, trim: true, required: true },
    logLevel: { type: String, enum: ["INFO", "WARN", "ERROR"], default: "INFO", index: true },
    status: { type: String, enum: ["SUCCESS", "PARTIAL", "FAILED"], default: "SUCCESS", index: true },
    responseTimeMs: { type: Number, default: 0 },
    message: { type: String, trim: true, default: "" },
    requestPayload: { type: Schema.Types.Mixed, default: null },
    responsePayload: { type: Schema.Types.Mixed, default: null },
    triggeredBy: { type: String, trim: true, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

integrationLogSchema.index({ organizationId: 1, createdAt: -1 });

export const Integration =
  mongoose.models.Integration || mongoose.model("Integration", integrationSchema);

export const IntegrationSyncRun =
  mongoose.models.IntegrationSyncRun ||
  mongoose.model("IntegrationSyncRun", integrationSyncRunSchema);

export const IntegrationLog =
  mongoose.models.IntegrationLog || mongoose.model("IntegrationLog", integrationLogSchema);
