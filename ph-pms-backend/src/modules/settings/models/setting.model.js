import mongoose from "mongoose";

const { Schema } = mongoose;

const settingAuditSchema = new Schema(
  {
    section: { type: String, trim: true, required: true },
    action: { type: String, trim: true, default: "UPDATE" },
    details: { type: String, trim: true, default: "" },
    byName: { type: String, trim: true, default: "Admin" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const systemSettingSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
      index: true,
    },
    localization: {
      language: { type: String, default: "English (India)" },
      timezone: { type: String, default: "Asia/Kolkata" },
      dateFormat: { type: String, default: "DD MMM YYYY" },
      timeFormat: { type: String, default: "24 Hour" },
      firstDayOfWeek: { type: String, default: "Monday" },
      currency: { type: String, default: "INR" },
      locale: { type: String, default: "en-IN" },
    },
    preferences: {
      enableNotifications: { type: Boolean, default: true },
      enableActivityFeed: { type: Boolean, default: true },
      defaultLandingPage: { type: String, default: "/dashboard" },
      autoLogoutMinutes: { type: Number, default: 30 },
      itemsPerPage: { type: Number, default: 25 },
      enableInlineEditing: { type: Boolean, default: true },
      showHelpTips: { type: Boolean, default: true },
    },
    security: {
      minPasswordLength: { type: Number, default: 8, min: 6, max: 32 },
      requireUppercase: { type: Boolean, default: true },
      requireLowercase: { type: Boolean, default: true },
      requireNumber: { type: Boolean, default: true },
      requireSpecial: { type: Boolean, default: true },
      passwordExpiryDays: { type: Number, default: 90 },
      preventPasswordReuse: { type: Number, default: 5 },
      enforceMfaForAdmins: { type: Boolean, default: false },
      maxConcurrentSessions: { type: Number, default: 3 },
    },
    branding: {
      appTitle: { type: String, default: "PHEOS PMS" },
      browserTabTitle: { type: String, default: "PH-PMS" },
      primaryColor: { type: String, default: "#0755e9" },
      secondaryColor: { type: String, default: "#079b62" },
      accentColor: { type: String, default: "#f59e0b" },
      poweredByText: { type: String, default: "PehalHealthcare Technologies" },
      showPoweredBy: { type: Boolean, default: true },
    },
    modules: {
      projects: { type: Boolean, default: true },
      resources: { type: Boolean, default: true },
      timesheets: { type: Boolean, default: true },
      qa: { type: Boolean, default: true },
      documents: { type: Boolean, default: true },
      reports: { type: Boolean, default: true },
      audit: { type: Boolean, default: true },
      integrations: { type: Boolean, default: true },
      finance: { type: Boolean, default: true },
    },
    backup: {
      autoBackup: { type: Boolean, default: true },
      frequency: { type: String, default: "Daily" },
      backupTime: { type: String, default: "02:00" },
      retentionDays: { type: Number, default: 180 },
      storageTarget: { type: String, default: "Primary Local + S3" },
      emailNotification: { type: Boolean, default: true },
      lastBackupAt: { type: Date, default: null },
    },
    maintenance: {
      enabled: { type: Boolean, default: false },
      message: { type: String, default: "System is under scheduled maintenance. Please try again shortly." },
    },
    auditTrail: { type: [settingAuditSchema], default: [] },
    updatedByName: { type: String, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

const workflowStepSchema = new Schema(
  {
    stepOrder: { type: Number, default: 1 },
    stepName: { type: String, required: true, trim: true },
    stepType: { type: String, enum: ["APPROVAL", "TASK", "NOTIFICATION", "CONDITION"], default: "APPROVAL" },
    approverRole: { type: String, trim: true, default: "Project Manager" },
    approvalCondition: { type: String, enum: ["ANY", "ALL"], default: "ANY" },
    slaHours: { type: Number, default: 24 },
    autoEscalate: { type: Boolean, default: false },
    escalateToRole: { type: String, trim: true, default: "Super Admin" },
    mandatoryComments: { type: Boolean, default: false },
  },
  { _id: true }
);

const workflowRuleSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    condition: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const workflowConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    workflowCode: { type: String, trim: true, default: "" },
    name: { type: String, required: true, trim: true },
    module: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    version: { type: String, default: "1.0" },
    status: { type: String, enum: ["ACTIVE", "INACTIVE", "DRAFT"], default: "ACTIVE" },
    enableNotifications: { type: Boolean, default: true },
    enableAuditTrail: { type: Boolean, default: true },
    allowDelegation: { type: Boolean, default: false },
    steps: { type: [workflowStepSchema], default: [] },
    rules: { type: [workflowRuleSchema], default: [] },
    updatedByName: { type: String, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

const masterDataItemSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    category: {
      type: String,
      required: true,
      index: true,
      enum: [
        "PROJECT_STATUS",
        "PRIORITY",
        "TASK_TYPE",
        "REQUIREMENT_TYPE",
        "WORK_TYPE",
        "BUG_SEVERITY",
        "BUG_PRIORITY",
        "TECHNOLOGY",
        "LEAVE_TYPE",
        "BILLING_TYPE",
        "LOCATION",
        "CURRENCY",
      ],
    },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, trim: true, default: "" },
    color: { type: String, trim: true, default: "#0755e9" },
    rank: { type: Number, default: 1 },
    isTerminal: { type: Boolean, default: false },
    billable: { type: Boolean, default: true },
    meta: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    updatedByName: { type: String, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

masterDataItemSchema.index({ organizationId: 1, category: 1, code: 1 }, { unique: true });

const featureFlagSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    flagKey: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    module: { type: String, trim: true, default: "Core" },
    featureType: { type: String, enum: ["RELEASE", "EXPERIMENT", "KILL_SWITCH", "OPERATIONAL"], default: "RELEASE" },
    enabled: { type: Boolean, default: false },
    environments: { type: [String], default: ["DEV", "QA"] },
    rolloutPercentage: { type: Number, default: 100, min: 0, max: 100 },
    targetGroups: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    history: {
      type: [
        {
          action: String,
          previousValue: String,
          newValue: String,
          byName: String,
          reason: String,
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    updatedByName: { type: String, default: "System" },
  },
  { timestamps: true, versionKey: false }
);

featureFlagSchema.index({ organizationId: 1, flagKey: 1 }, { unique: true });

export const SystemSetting =
  mongoose.models.SystemSetting || mongoose.model("SystemSetting", systemSettingSchema);
export const WorkflowConfig =
  mongoose.models.WorkflowConfig || mongoose.model("WorkflowConfig", workflowConfigSchema);
export const MasterDataItem =
  mongoose.models.MasterDataItem || mongoose.model("MasterDataItem", masterDataItemSchema);
export const FeatureFlag =
  mongoose.models.FeatureFlag || mongoose.model("FeatureFlag", featureFlagSchema);
