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

const riskSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true },
    riskCode: { type: String, trim: true, uppercase: true, default: "", index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    projectName: { type: String, trim: true, default: "" },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    description: { type: String, trim: true, default: "", maxlength: 2000 },
    category: {
      type: String,
      enum: ["TECHNICAL", "SCHEDULE", "BUDGET", "RESOURCE", "SECURITY", "SCOPE", "VENDOR", "COMPLIANCE"],
      default: "TECHNICAL",
      index: true,
    },
    probability: { type: Number, min: 1, max: 5, default: 3 },
    impact: { type: Number, min: 1, max: 5, default: 3 },
    score: { type: Number, min: 1, max: 25, default: 9, index: true },
    severityLevel: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      default: "MEDIUM",
      index: true,
    },
    responseStrategy: {
      type: String,
      enum: ["MITIGATE", "AVOID", "TRANSFER", "ACCEPT"],
      default: "MITIGATE",
    },
    responsePlan: { type: String, trim: true, default: "", maxlength: 1500 },
    contingencyPlan: { type: String, trim: true, default: "", maxlength: 1500 },
    ownerId: { type: Schema.Types.ObjectId, ref: "Employee", default: null },
    ownerName: { type: String, trim: true, default: "" },
    targetReviewDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ["IDENTIFIED", "ASSESSING", "MITIGATING", "MONITORING", "REALIZED", "CLOSED"],
      default: "IDENTIFIED",
      index: true,
    },
    escalatedToIssueId: { type: Schema.Types.ObjectId, ref: "Issue", default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

riskSchema.pre("save", function (next) {
  const p = Math.max(1, Math.min(5, Number(this.probability || 3)));
  const i = Math.max(1, Math.min(5, Number(this.impact || 3)));
  this.probability = p;
  this.impact = i;
  this.score = p * i;
  if (this.score >= 16) this.severityLevel = "CRITICAL";
  else if (this.score >= 10) this.severityLevel = "HIGH";
  else if (this.score >= 5) this.severityLevel = "MEDIUM";
  else this.severityLevel = "LOW";
  next();
});

export const Risk = mongoose.models.Risk || mongoose.model("Risk", riskSchema);
