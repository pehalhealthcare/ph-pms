import mongoose from "mongoose";

const { Schema } = mongoose;

export const DOCUMENT_CATEGORIES = [
  "BRD",
  "FSD",
  "HLD",
  "LLD",
  "UIUX",
  "API",
  "QA",
  "UAT",
  "CONTRACT",
  "CLIENT",
  "RELEASE",
  "MISC",
  // Legacy compatibility
  "GENERAL",
  "LEGAL",
  "FINANCE",
  "HR",
  "POLICY",
  "OTHER",
];

export const DOCUMENT_STATUSES = [
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
];

const permissionEntrySchema = new Schema(
  {
    principalType: { type: String, enum: ["USER", "GROUP"], default: "USER" },
    principalId: { type: String, trim: true, default: "" },
    name: { type: String, trim: true, required: true },
    email: { type: String, trim: true, default: "" },
    role: {
      type: String,
      enum: ["OWNER", "EDITOR", "COMMENTER", "VIEWER", "NO_ACCESS"],
      default: "VIEWER",
    },
    source: { type: String, enum: ["DIRECT", "INHERITED"], default: "DIRECT" },
    allowDownload: { type: Boolean, default: true },
    allowPrint: { type: Boolean, default: true },
    allowCopy: { type: Boolean, default: true },
    allowShare: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
    grantedBy: { type: String, trim: true, default: "" },
    grantedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const versionEntrySchema = new Schema(
  {
    version: { type: String, trim: true, required: true },
    fileName: { type: String, trim: true, required: true },
    fileUrl: { type: String, trim: true, default: "" },
    localFilePath: { type: String, trim: true, default: "" },
    mimeType: { type: String, trim: true, default: "application/octet-stream" },
    sizeBytes: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: "" },
    textSnapshot: { type: String, default: "" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    uploadedByName: { type: String, trim: true, default: "" },
    uploadedAt: { type: Date, default: Date.now },
    restoredFrom: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const approvalHistorySchema = new Schema(
  {
    stage: { type: String, trim: true, default: "SUBMITTED" },
    action: { type: String, trim: true, required: true },
    byName: { type: String, trim: true, default: "" },
    comments: { type: String, trim: true, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const activityLogSchema = new Schema(
  {
    action: { type: String, trim: true, required: true },
    byName: { type: String, trim: true, default: "System" },
    details: { type: String, trim: true, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const documentFolderSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    projectName: { type: String, trim: true, default: "" },
    parentId: { type: Schema.Types.ObjectId, ref: "DocumentFolder", default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    color: { type: String, trim: true, default: "#f59e0b" },
    permissions: { type: [permissionEntrySchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, trim: true, default: "" },
    archivedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true, versionKey: false }
);

documentFolderSchema.index({ organizationId: 1, parentId: 1, name: 1 });

const documentSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
      index: true,
    },
    docCode: { type: String, trim: true, index: true, default: "" },
    folderId: { type: Schema.Types.ObjectId, ref: "DocumentFolder", default: null, index: true },
    folderPath: { type: String, trim: true, default: "/" },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    projectName: { type: String, trim: true, default: "" },
    requirementId: { type: Schema.Types.ObjectId, ref: "Requirement", default: null },
    milestoneId: { type: Schema.Types.ObjectId, ref: "Milestone", default: null },
    sprintId: { type: Schema.Types.ObjectId, ref: "Sprint", default: null },
    module: { type: String, trim: true, default: "" },

    title: { type: String, required: true, trim: true, maxlength: 220 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: "BRD",
      index: true,
    },
    tags: { type: [String], default: [] },
    confidentiality: {
      type: String,
      enum: ["PUBLIC", "INTERNAL", "CONFIDENTIAL", "RESTRICTED"],
      default: "INTERNAL",
    },
    retentionPeriod: { type: String, trim: true, default: "Project + 3 Years" },
    ownerName: { type: String, trim: true, default: "" },

    // File storage
    fileName: { type: String, required: true, trim: true, maxlength: 255 },
    fileUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    localFilePath: { type: String, trim: true, default: "" },
    storageProvider: {
      type: String,
      enum: ["LOCAL", "CLOUDINARY", "S3", "GOOGLE_DRIVE", "ONEDRIVE", "DROPBOX", "EXTERNAL"],
      default: "LOCAL",
    },
    storagePublicId: { type: String, default: null, select: false },
    mimeType: { type: String, default: "application/octet-stream", maxlength: 140 },
    fileExtension: { type: String, trim: true, default: "" },
    sizeBytes: { type: Number, default: 0, min: 0 },
    textContent: { type: String, default: "" },

    // Versioning (DOC-004)
    currentVersion: { type: String, trim: true, default: "v1.0" },
    versions: { type: [versionEntrySchema], default: [] },

    // Approval & Governance Lifecycle (DOC-Catg-WF-GDI)
    status: {
      type: String,
      enum: DOCUMENT_STATUSES,
      default: "DRAFT",
      index: true,
    },
    approvalStage: {
      type: String,
      enum: ["DRAFT", "SUBMITTED", "TECHNICAL_REVIEW", "PROJECT_REVIEW", "CLIENT_APPROVAL", "PUBLISHED"],
      default: "DRAFT",
    },
    approvalHistory: { type: [approvalHistorySchema], default: [] },

    // Permissions & Sharing (DOC-005)
    inheritanceMode: {
      type: String,
      enum: ["INHERIT", "BREAK", "INHERIT_AND_ADD"],
      default: "INHERIT",
    },
    allowExternalShare: { type: Boolean, default: false },
    shareLinkToken: { type: String, trim: true, default: "" },
    shareLinkExpiry: { type: Date, default: null },
    permissions: { type: [permissionEntrySchema], default: [] },

    // Audit & Ownership
    activityLog: { type: [activityLogSchema], default: [] },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    uploadedByName: { type: String, trim: true, default: "" },
    archivedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true, versionKey: false }
);

documentSchema.index({ organizationId: 1, createdAt: -1 });
documentSchema.index({ organizationId: 1, category: 1, createdAt: -1 });
documentSchema.index({ organizationId: 1, folderId: 1, createdAt: -1 });

export const DocumentFolder =
  mongoose.models.DocumentFolder ||
  mongoose.model("DocumentFolder", documentFolderSchema);

export const DocumentRecord =
  mongoose.models.DocumentRecord ||
  mongoose.model("DocumentRecord", documentSchema);
