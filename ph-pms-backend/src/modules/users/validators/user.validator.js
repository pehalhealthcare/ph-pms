import { z } from "zod";

const objectId = z
  .string()
  .regex(
    /^[a-f\d]{24}$/i,
    "Invalid MongoDB ObjectId."
  );

const optionalObjectId =
  objectId.optional().nullable().or(
    z.literal("")
  );

const passwordSchema = z
  .string()
  .min(
    8,
    "Password must contain at least 8 characters."
  )
  .max(
    128,
    "Password cannot exceed 128 characters."
  );

const accessPolicySchema =
  z.object({
    projectAccess: z
      .object({
        mode: z.enum([
          "ALL",
          "SELECTED",
          "NONE",
        ]),

        projectIds: z
          .array(objectId)
          .default([]),
      })
      .default({
        mode: "ALL",
        projectIds: [],
      }),

    dataScope: z
      .enum([
        "ALL",
        "SELF",
        "TEAM",
        "DEPARTMENT",
        "PROJECT",
        "CLIENT",
        "ORGANIZATION",
      ])
      .default("ORGANIZATION"),

    conditions: z
      .object({
        allowOwnData: z.boolean().default(true),

        allowTeamData: z
          .boolean()
          .default(false),

        allowDepartmentData: z
          .boolean()
          .default(false),

        allowClientData: z
          .boolean()
          .default(false),

        allowFinancialData: z
          .boolean()
          .default(false),
      })
      .default({}),

    additionalAccess: z
      .object({
        timesheetSubmission:
          z.boolean().default(false),

        expenseSubmission:
          z.boolean().default(false),

        resourceAllocation:
          z.boolean().default(false),

        budgetView:
          z.boolean().default(false),

        financialApprovals:
          z.boolean().default(false),
      })
      .default({}),
  })
  .superRefine(
    (value, ctx) => {
      if (
        value.projectAccess.mode ===
          "SELECTED" &&
        value.projectAccess.projectIds
          .length === 0
      ) {
        ctx.addIssue({
          code:
            z.ZodIssueCode.custom,
          path: [
            "projectAccess",
            "projectIds",
          ],
          message:
            "At least one project is required for selected project access.",
        });
      }

      if (
        value.projectAccess.mode !==
          "SELECTED" &&
        value.projectAccess.projectIds
          .length > 0
      ) {
        ctx.addIssue({
          code:
            z.ZodIssueCode.custom,
          path: [
            "projectAccess",
            "projectIds",
          ],
          message:
            "Project IDs are allowed only when project access is SELECTED.",
        });
      }
    }
  );

const workInformationSchema =
  z.object({
    employeeCode: z
      .string()
      .trim()
      .max(50)
      .optional()
      .or(z.literal("")),

    departmentId:
      optionalObjectId,

    designationId:
      optionalObjectId,

    managerId:
      optionalObjectId,

    joiningDate: z
      .string()
      .optional()
      .or(z.literal("")),

    employmentType: z
      .enum([
        "FULL_TIME",
        "PART_TIME",
        "CONTRACT",
        "INTERN",
        "FREELANCE",
        "CONSULTANT",
      ])
      .optional(),

    location: z
      .string()
      .trim()
      .max(120)
      .optional()
      .or(z.literal("")),

    timeZone: z
      .string()
      .trim()
      .max(80)
      .optional()
      .or(z.literal("")),

    workShift: z
      .string()
      .trim()
      .max(120)
      .optional()
      .or(z.literal("")),

    costCenter: z
      .string()
      .trim()
      .max(100)
      .optional()
      .or(z.literal("")),

    primaryProjectId:
      optionalObjectId,

    bio: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .or(z.literal("")),
  });

const baseUserSchema =
  z.object({
    firstName: z
      .string()
      .trim()
      .min(
        1,
        "First name is required."
      )
      .max(60),

    lastName: z
      .string()
      .trim()
      .min(
        1,
        "Last name is required."
      )
      .max(60),

    email: z
      .string()
      .trim()
      .email(
        "A valid email address is required."
      )
      .max(254),

    username: z
      .string()
      .trim()
      .min(
        3,
        "Username must contain at least 3 characters."
      )
      .max(80)
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        "Username can contain letters, numbers, dot, underscore and hyphen only."
      ),

    phone: z
      .string()
      .trim()
      .max(30)
      .optional()
      .or(z.literal("")),

    status: z.enum([
      "ACTIVE",
      "INACTIVE",
      "SUSPENDED",
      "LOCKED",
    ]),

    accountType: z
      .enum([
        "REGULAR",
        "SYSTEM",
        "CLIENT",
        "CONTRACTOR",
        "SERVICE",
      ])
      .default("REGULAR"),

    roleIds: z
      .array(objectId)
      .default([]),

    permissions: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(150)
      )
      .default([]),

    mfaEnabled:
      z.boolean().default(false),

    mfaMethod: z
      .enum([
        "NONE",
        "AUTHENTICATOR",
        "SMS",
        "EMAIL",
      ])
      .default("NONE"),

    workInformation:
      workInformationSchema
        .optional(),

    accessPolicy:
      accessPolicySchema.optional(),
  });

export const createUserSchema =
  baseUserSchema
    .extend({
      password:
        passwordSchema,

      confirmPassword:
        z.string(),
    })
    .superRefine(
      (value, ctx) => {
        if (
          value.password !==
          value.confirmPassword
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,
            path: [
              "confirmPassword",
            ],
            message:
              "Password and confirm password do not match.",
          });
        }

        if (
          value.mfaEnabled &&
          value.mfaMethod ===
            "NONE"
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,
            path: [
              "mfaMethod",
            ],
            message:
              "MFA method is required when MFA is enabled.",
          });
        }
      }
    );

export const updateUserSchema =
  baseUserSchema
    .extend({
      password:
        passwordSchema
          .optional()
          .or(z.literal("")),

      confirmPassword:
        z.string()
          .optional()
          .or(z.literal("")),
    })
    .superRefine(
      (value, ctx) => {
        if (
          value.password &&
          value.password !==
            value.confirmPassword
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,
            path: [
              "confirmPassword",
            ],
            message:
              "Password and confirm password do not match.",
          });
        }

        if (
          value.mfaEnabled &&
          value.mfaMethod ===
            "NONE"
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,
            path: [
              "mfaMethod",
            ],
            message:
              "MFA method is required when MFA is enabled.",
          });
        }
      }
    );

export const userIdParamSchema =
  z.object({
    id: objectId,
  });