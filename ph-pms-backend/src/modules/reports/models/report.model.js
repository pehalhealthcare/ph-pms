import mongoose from "mongoose";

const { Schema } = mongoose;

export const REPORT_TYPES = [
  "PROJECT_PERFORMANCE",
  "RESOURCE_UTILIZATION",
  "TIMESHEET_PRODUCTIVITY",
  "QA_DEFECTS",
  "FINANCIAL",
  "CLIENT_DELIVERY",
  "DOCUMENTS",
];

const savedReportViewSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    reportType: { type: String, enum: REPORT_TYPES, default: "PROJECT_PERFORMANCE" },
    category: { type: String, trim: true, default: "Project Reports" },
    filters: { type: Schema.Types.Mixed, default: {} },
    isFavorite: { type: Boolean, default: false },
    isDefault: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, trim: true, default: "" },
    lastRunAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false }
);

const scheduledReportSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    reportType: { type: String, enum: REPORT_TYPES, default: "PROJECT_PERFORMANCE" },
    frequency: { type: String, enum: ["DAILY", "WEEKLY", "MONTHLY"], default: "WEEKLY" },
    dayOfWeek: { type: String, trim: true, default: "Monday" },
    timeOfDay: { type: String, trim: true, default: "09:00" },
    format: { type: String, enum: ["PDF", "CSV", "XLSX", "JSON"], default: "PDF" },
    recipients: { type: [String], default: [] },
    includeCharts: { type: Boolean, default: true },
    includeSummary: { type: Boolean, default: true },
    filters: { type: Schema.Types.Mixed, default: {} },
    enabled: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, trim: true, default: "" },
    lastSentAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

const reportExportLogSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    reportType: { type: String, trim: true, required: true },
    reportName: { type: String, trim: true, required: true },
    format: { type: String, enum: ["PDF", "CSV", "XLSX", "JSON"], default: "CSV" },
    rowCount: { type: Number, default: 0 },
    appliedFilters: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["COMPLETED", "FAILED"], default: "COMPLETED" },
    exportedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    exportedByName: { type: String, trim: true, default: "" },
    exportedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false }
);

reportExportLogSchema.index({ organizationId: 1, exportedAt: -1 });

export const SavedReportView =
  mongoose.models.SavedReportView ||
  mongoose.model("SavedReportView", savedReportViewSchema);

export const ScheduledReport =
  mongoose.models.ScheduledReport ||
  mongoose.model("ScheduledReport", scheduledReportSchema);

export const ReportExportLog =
  mongoose.models.ReportExportLog ||
  mongoose.model("ReportExportLog", reportExportLogSchema);
