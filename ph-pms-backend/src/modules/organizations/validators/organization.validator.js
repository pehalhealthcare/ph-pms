import { z } from "zod";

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

/*
|--------------------------------------------------------------------------
| Reusable Schemas
|--------------------------------------------------------------------------
*/

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format.");

const nullableTrimmedString = (max = 255) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional();

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())
  .nullable()
  .optional();

const phoneSchema = z
  .string()
  .trim()
  .min(5)
  .max(30)
  .regex(
    /^[+()0-9.\-\s]+$/,
    "Enter a valid phone number."
  )
  .nullable()
  .optional();

const urlSchema = z
  .string()
  .trim()
  .max(255)
  .url()
  .refine(
    (value) => {
      try {
        return ["http:", "https:"].includes(
          new URL(value).protocol
        );
      } catch {
        return false;
      }
    },
    {
      message: "Website must use HTTP or HTTPS.",
    }
  )
  .nullable()
  .optional();

const hexColorSchema = z
  .string()
  .trim()
  .regex(
    /^#[0-9a-fA-F]{6}$/,
    "Use a 6-digit hex color."
  );

const currencySchema = z
  .string()
  .trim()
  .length(3)
  .regex(/^[a-zA-Z]{3}$/)
  .transform((value) => value.toUpperCase());

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine(
    (value) => {
      try {
        new Intl.DateTimeFormat("en-US", {
          timeZone: value,
        });

        return true;
      } catch {
        return false;
      }
    },
    {
      message: "Enter a valid IANA timezone.",
    }
  );

const optionalDateSchema = z
  .union([
    z.coerce.date(),
    z.null(),
  ])
  .optional();

/*
|--------------------------------------------------------------------------
| Create Organization
|--------------------------------------------------------------------------
*/

const createOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(160),

    legalName: nullableTrimmedString(200),

    shortName: nullableTrimmedString(80),

    industry: nullableTrimmedString(120),

    organizationType: z
      .enum(ORGANIZATION_TYPES)
      .optional(),

    establishedOn: optionalDateSchema,

    gstin: z
      .string()
      .trim()
      .max(20)
      .transform((value) => value.toUpperCase())
      .nullable()
      .optional(),

    pan: z
      .string()
      .trim()
      .max(20)
      .transform((value) => value.toUpperCase())
      .nullable()
      .optional(),

    website: urlSchema,

    employeeStrength: z
      .coerce
      .number()
      .int()
      .min(0)
      .max(100000000)
      .optional(),

    description: nullableTrimmedString(2000),

    email: emailSchema,

    phone: phoneSchema,

    alternateEmail: emailSchema,

    alternatePhone: phoneSchema,

    addressLine1: nullableTrimmedString(250),

    addressLine2: nullableTrimmedString(250),

    city: nullableTrimmedString(100),

    state: nullableTrimmedString(100),

    country: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .default(ORGANIZATION_DEFAULTS.COUNTRY),

    postalCode: nullableTrimmedString(20),

    logo: nullableTrimmedString(1000),

    favicon: nullableTrimmedString(1000),

    loginBackground: nullableTrimmedString(1000),

    timezone: timezoneSchema.default(
      ORGANIZATION_DEFAULTS.TIMEZONE
    ),

    currency: currencySchema.default(
      ORGANIZATION_DEFAULTS.CURRENCY
    ),
  })
  .strict();

/*
|--------------------------------------------------------------------------
| Update Organization Profile
|--------------------------------------------------------------------------
*/

const updateOrganizationSchema = createOrganizationSchema
  .omit({
    country: true,
    timezone: true,
    currency: true,
  })
  .partial()
  .strict();

/*
|--------------------------------------------------------------------------
| Update Branding
|--------------------------------------------------------------------------
*/

const updateBrandingSchema = z
  .object({
    primaryColor: hexColorSchema.optional(),

    secondaryColor: hexColorSchema.optional(),

    accentColor: hexColorSchema.optional(),

    sidebarTheme: z
      .enum(ORGANIZATION_SIDEBAR_THEMES)
      .optional(),

    logo: nullableTrimmedString(1000),

    favicon: nullableTrimmedString(1000),

    loginBackground: nullableTrimmedString(1000),
  })
  .strict();

/*
|--------------------------------------------------------------------------
| Update Configuration
|--------------------------------------------------------------------------
*/

const updateConfigurationSchema = z
  .object({
    dateFormat: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    timeFormat: z
      .enum(ORGANIZATION_TIME_FORMATS)
      .optional(),

    firstDayOfWeek: z
      .enum(ORGANIZATION_WEEK_DAYS)
      .optional(),

    fiscalYearStartMonth: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(12)
      .optional(),

    language: z
      .string()
      .trim()
      .min(2)
      .max(20)
      .transform((value) => value.toLowerCase())
      .optional(),

    timezone: timezoneSchema.optional(),

    currency: currencySchema.optional(),

    workingDays: z
      .array(z.enum(ORGANIZATION_WEEK_DAYS))
      .max(7)
      .refine(
        (days) => new Set(days).size === days.length,
        "Working days must not contain duplicates."
      )
      .optional(),

    weekHours: z
      .coerce
      .number()
      .min(0)
      .max(168)
      .optional(),

    hoursPerDay: z
      .coerce
      .number()
      .min(0)
      .max(24)
      .optional(),
  })
  .strict();

/*
|--------------------------------------------------------------------------
| Update Preferences
|--------------------------------------------------------------------------
*/

const updatePreferencesSchema = z
  .object({
    allowUsersToSignUp: z.boolean().optional(),

    emailNotifications: z.boolean().optional(),

    taskDueDateReminders: z.boolean().optional(),

    projectStatusAlerts: z.boolean().optional(),

    enableTimesheetApproval: z.boolean().optional(),

    enableBudgetAlerts: z.boolean().optional(),

    defaultTaskView: z
      .enum(ORGANIZATION_TASK_VIEWS)
      .optional(),

    itemsPerPage: z
      .union([
        z.literal(10),
        z.literal(25),
        z.literal(50),
        z.literal(100),
      ])
      .optional(),

    themeMode: z
      .enum(ORGANIZATION_THEME_MODES)
      .optional(),
  })
  .strict();

/*
|--------------------------------------------------------------------------
| Params, Status and List Query
|--------------------------------------------------------------------------
*/

const organizationIdSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const organizationStatusSchema = z
  .object({
    status: z.enum(
      Object.values(ORGANIZATION_STATUS)
    ),
  })
  .strict();

const organizationListQuerySchema = z
  .object({
    page: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .optional(),

    limit: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .optional(),
  })
  .strict();

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

export {
  objectIdSchema,
  organizationIdSchema,
  createOrganizationSchema,
  updateOrganizationSchema,
  updateBrandingSchema,
  updateConfigurationSchema,
  updatePreferencesSchema,
  organizationStatusSchema,
  organizationListQuerySchema,
};