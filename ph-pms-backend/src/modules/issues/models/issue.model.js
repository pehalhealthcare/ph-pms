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

const issueSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true },
    issueCode: { type: String, trim: true, uppercase: true, default: "", index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    projectName: { type: String, trim: true, default: "" },
    linkedRiskId: { type: Schema.Types.ObjectId, ref: "Risk", default: null },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    description: { type: String, trim: true, default: "", maxlength: 2000 },
    category: {
      type: String,
      enum: ["BLOCKER", "DELIVERY", "TECHNICAL", "CLIENT", "RESOURCE", "INFRASTRUCTURE", "COMPLIANCE"],
      default: "DELIVERY",
      index: true,
    },
    priority: {
      type: String,
      enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
      default: "MEDIUM",
      index: true,
    },
    severity: {
      type: String,
      enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
      default: "MEDIUM",
      index: true,
    },
    status: {
      type: String,
      enum: ["OPEN", "IN_PROGRESS", "ESCALATED", "RESOLVED", "CLOSED"],
      default: "OPEN",
      index: true,
    },
    ownerId: { type: Schema.Types.ObjectId, ref: "Employee", default: null },
    ownerName: { type: String, trim: true, default: "" },
    reportedByName: { type: String, trim: true, default: "" },
    dueDate: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    rootCause: { type: String, trim: true, default: "", maxlength: 1500 },
    resolution: { type: String, trim: true, default: "", maxlength: 1500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

export const Issue = mongoose.models.Issue || mongoose.model("Issue", issueSchema);
