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

/* ============================================================
   ORG-004: ORGANIZATION LOCATIONS / BRANCHES
============================================================ */
const organizationLocationSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    locationCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    type: {
      type: String,
      enum: ["HEAD_OFFICE", "BRANCH", "REMOTE", "CLIENT_SITE"],
      default: "BRANCH",
      index: true,
    },
    region: {
      type: String,
      trim: true,
      default: "India",
      maxlength: 80,
    },
    parentLocationId: {
      type: Schema.Types.ObjectId,
      ref: "OrganizationLocation",
      default: null,
    },
    address: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
    city: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    state: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    country: {
      type: String,
      trim: true,
      default: "India",
      maxlength: 100,
    },
    postalCode: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    timezone: {
      type: String,
      trim: true,
      default: "Asia/Kolkata",
      maxlength: 80,
    },
    email: {
      type: String,
      trim: true,
      default: "",
      maxlength: 160,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 40,
    },
    managerName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },
    settings: {
      allowTimeTracking: { type: Boolean, default: true },
      enableTimesheetApproval: { type: Boolean, default: true },
      enableProjectCreation: { type: Boolean, default: true },
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

organizationLocationSchema.index(
  { organizationId: 1, locationCode: 1 },
  { unique: true }
);

/* ============================================================
   ORG-005: WORKING & HOLIDAY CALENDARS
============================================================ */
const holidayItemSchema = new Schema(
  {
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    name: { type: String, required: true, trim: true, maxlength: 140 },
    type: {
      type: String,
      enum: ["GAZETTED", "OPTIONAL", "RESTRICTED"],
      default: "GAZETTED",
    },
    repeat: {
      type: String,
      enum: ["YEARLY", "ONCE"],
      default: "YEARLY",
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
    notes: { type: String, trim: true, default: "", maxlength: 300 },
  },
  { _id: true }
);

const workingCalendarSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    calendarCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      maxlength: 40,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: "OrganizationLocation",
      default: null,
      index: true,
    },
    locationName: {
      type: String,
      trim: true,
      default: "All Locations",
      maxlength: 160,
    },
    calendarType: {
      type: String,
      enum: ["STANDARD", "REGIONAL", "CLIENT"],
      default: "STANDARD",
      index: true,
    },
    year: {
      type: Number,
      required: true,
      default: () => new Date().getFullYear(),
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    workingDays: {
      type: [String],
      default: ["MON", "TUE", "WED", "THU", "FRI"],
    },
    workStartTime: {
      type: String,
      trim: true,
      default: "09:30",
    },
    workEndTime: {
      type: String,
      trim: true,
      default: "18:30",
    },
    breakMinutes: {
      type: Number,
      default: 60,
      min: 0,
      max: 240,
    },
    dailyWorkHours: {
      type: Number,
      default: 8,
      min: 1,
      max: 24,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    holidays: {
      type: [holidayItemSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    auditLog: { type: [auditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

workingCalendarSchema.index({ organizationId: 1, year: -1, status: 1 });

export const OrganizationLocation =
  mongoose.models.OrganizationLocation ||
  mongoose.model("OrganizationLocation", organizationLocationSchema);

export const WorkingCalendar =
  mongoose.models.WorkingCalendar ||
  mongoose.model("WorkingCalendar", workingCalendarSchema);
