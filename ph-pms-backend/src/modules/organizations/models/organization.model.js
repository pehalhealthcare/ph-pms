import mongoose from "mongoose";

import {
  ORGANIZATION_DEFAULTS,
  ORGANIZATION_SIDEBAR_THEMES,
  ORGANIZATION_STATUS,
  ORGANIZATION_TASK_VIEWS,
  ORGANIZATION_THEME_MODES,
  ORGANIZATION_TIME_FORMATS,
  ORGANIZATION_TYPES,
  ORGANIZATION_WEEK_DAYS,
} from "../constants/organization.constants.js";

const { Schema } = mongoose;

const userRef = {
  type: Schema.Types.ObjectId,
  ref: "User",
};

/*
|--------------------------------------------------------------------------
| Contact Schema
|--------------------------------------------------------------------------
*/

const contactSchema = new Schema(
  {
    primaryEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: null,
    },

    primaryPhone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },

    alternateEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: null,
    },

    alternatePhone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },
  },
  {
    _id: false,
    strict: "throw",
  }
);

/*
|--------------------------------------------------------------------------
| Address Schema
|--------------------------------------------------------------------------
*/

const addressSchema = new Schema(
  {
    addressLine1: {
      type: String,
      trim: true,
      maxlength: 250,
      default: null,
    },

    addressLine2: {
      type: String,
      trim: true,
      maxlength: 250,
      default: null,
    },

    city: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    state: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    country: {
      type: String,
      trim: true,
      maxlength: 100,
      default: ORGANIZATION_DEFAULTS.COUNTRY,
    },

    postalCode: {
      type: String,
      trim: true,
      maxlength: 20,
      default: null,
    },
  },
  {
    _id: false,
    strict: "throw",
  }
);

/*
|--------------------------------------------------------------------------
| Branding Schema
|--------------------------------------------------------------------------
*/

const brandingSchema = new Schema(
  {
    primaryColor: {
      type: String,
      trim: true,
      uppercase: true,
      match: /^#[0-9A-F]{6}$/,
      default: "#1E40AF",
    },

    secondaryColor: {
      type: String,
      trim: true,
      uppercase: true,
      match: /^#[0-9A-F]{6}$/,
      default: "#0F172A",
    },

    accentColor: {
      type: String,
      trim: true,
      uppercase: true,
      match: /^#[0-9A-F]{6}$/,
      default: "#F59E0B",
    },

    sidebarTheme: {
      type: String,
      enum: ORGANIZATION_SIDEBAR_THEMES,
      default: ORGANIZATION_DEFAULTS.SIDEBAR_THEME,
    },

    logo: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    favicon: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    loginBackground: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
  },
  {
    _id: false,
    strict: "throw",
  }
);

/*
|--------------------------------------------------------------------------
| Configuration Schema
|--------------------------------------------------------------------------
*/

const configurationSchema = new Schema(
  {
    dateFormat: {
      type: String,
      trim: true,
      maxlength: 50,
      default: ORGANIZATION_DEFAULTS.DATE_FORMAT,
    },

    timeFormat: {
      type: String,
      enum: ORGANIZATION_TIME_FORMATS,
      default: ORGANIZATION_DEFAULTS.TIME_FORMAT,
    },

    firstDayOfWeek: {
      type: String,
      enum: ORGANIZATION_WEEK_DAYS,
      default: ORGANIZATION_DEFAULTS.FIRST_DAY_OF_WEEK,
    },

    fiscalYearStartMonth: {
      type: Number,
      min: 1,
      max: 12,
      validate: Number.isInteger,
      default: ORGANIZATION_DEFAULTS.FISCAL_YEAR_START_MONTH,
    },

    language: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 20,
      default: ORGANIZATION_DEFAULTS.LANGUAGE,
    },

    timezone: {
      type: String,
      trim: true,
      maxlength: 100,
      default: ORGANIZATION_DEFAULTS.TIMEZONE,
    },

    currency: {
      type: String,
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/,
      default: ORGANIZATION_DEFAULTS.CURRENCY,
    },

    workingDays: {
      type: [
        {
          type: String,
          enum: ORGANIZATION_WEEK_DAYS,
        },
      ],

      default: [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
      ],

      validate: {
        validator(days) {
          return (
            Array.isArray(days) &&
            new Set(days).size === days.length
          );
        },

        message: "Working days must not contain duplicates.",
      },
    },

    weekHours: {
      type: Number,
      min: 0,
      max: 168,
      default: ORGANIZATION_DEFAULTS.WEEK_HOURS,
    },

    hoursPerDay: {
      type: Number,
      min: 0,
      max: 24,
      default: ORGANIZATION_DEFAULTS.HOURS_PER_DAY,
    },
  },
  {
    _id: false,
    strict: "throw",
  }
);

/*
|--------------------------------------------------------------------------
| Preferences Schema
|--------------------------------------------------------------------------
*/

const preferencesSchema = new Schema(
  {
    allowUsersToSignUp: {
      type: Boolean,
      default: false,
    },

    emailNotifications: {
      type: Boolean,
      default: true,
    },

    taskDueDateReminders: {
      type: Boolean,
      default: true,
    },

    projectStatusAlerts: {
      type: Boolean,
      default: true,
    },

    enableTimesheetApproval: {
      type: Boolean,
      default: true,
    },

    enableBudgetAlerts: {
      type: Boolean,
      default: true,
    },

    defaultTaskView: {
      type: String,
      enum: ORGANIZATION_TASK_VIEWS,
      default: ORGANIZATION_DEFAULTS.TASK_VIEW,
    },

    itemsPerPage: {
      type: Number,
      enum: [10, 25, 50, 100],
      default: ORGANIZATION_DEFAULTS.ITEMS_PER_PAGE,
    },

    themeMode: {
      type: String,
      enum: ORGANIZATION_THEME_MODES,
      default: ORGANIZATION_DEFAULTS.THEME_MODE,
    },
  },
  {
    _id: false,
    strict: "throw",
  }
);

/*
|--------------------------------------------------------------------------
| Organization Schema
|--------------------------------------------------------------------------
*/

const organizationSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Organization name is required."],
      trim: true,
      minlength: 2,
      maxlength: 160,
    },

    legalName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: null,
    },

    shortName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },

    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      unique: true,
      immutable: true,
    },

    industry: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },

    organizationType: {
      type: String,
      enum: ORGANIZATION_TYPES,
      default: "PRIVATE_LIMITED",
    },

    establishedOn: {
      type: Date,
      default: null,
    },

    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: null,
    },

    pan: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: null,
    },

    website: {
      type: String,
      trim: true,
      maxlength: 255,
      default: null,
    },

    employeeStrength: {
      type: Number,
      min: 0,
      validate: Number.isInteger,
      default: 0,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },

    contact: {
      type: contactSchema,
      default: () => ({}),
    },

    address: {
      type: addressSchema,
      default: () => ({}),
    },

    branding: {
      type: brandingSchema,
      default: () => ({}),
    },

    configuration: {
      type: configurationSchema,
      default: () => ({}),
    },

    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },

    status: {
      type: String,
      enum: Object.values(ORGANIZATION_STATUS),
      default: ORGANIZATION_STATUS.ACTIVE,
      index: true,
    },

    createdBy: {
      ...userRef,
      required: true,
      immutable: true,
      index: true,
    },

    updatedBy: {
      ...userRef,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
    minimize: false,
  }
);

/*
|--------------------------------------------------------------------------
| Indexes
|--------------------------------------------------------------------------
*/

organizationSchema.index({
  status: 1,
  createdAt: -1,
});

organizationSchema.index({
  industry: 1,
});

organizationSchema.index({
  organizationType: 1,
});

organizationSchema.index(
  { gstin: 1 },
  { sparse: true }
);

organizationSchema.index(
  { pan: 1 },
  { sparse: true }
);

/*
|--------------------------------------------------------------------------
| Model Export
|--------------------------------------------------------------------------
*/

export const Organization =
  mongoose.models.Organization ||
  mongoose.model("Organization", organizationSchema);