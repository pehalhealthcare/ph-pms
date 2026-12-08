import { z } from 'zod';

/**
 * =========================================================
 * COMMON SCHEMAS
 * =========================================================
 */

/**
 * MongoDB ObjectId
 */
const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId.'
  );

/**
 * Nullable ObjectId or string ID/code (accepts empty string, null, undefined)
 */
const nullableObjectId = z
  .union([
    objectIdSchema,
    z.string().trim().min(1),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => (val && val !== '' ? val : null))
  .optional();

/**
 * Nullable string
 */
const nullableString = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional();

/**
 * Nullable ISO datetime (accepts ISO string, YYYY-MM-DD, empty string, null)
 */
const nullableDate = z
  .union([
    z.string().trim().datetime({
      offset: true,
    }),
    z.string().trim().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (!val || val === '') return null;
    try {
      return new Date(val).toISOString();
    } catch {
      return null;
    }
  })
  .optional();

/**
 * Nullable non-negative number
 */
const nullableNonNegativeNumber = z
  .number()
  .min(0)
  .nullable()
  .optional();

/**
 * Technology list
 */
const technologyArraySchema = z
  .array(
    z
      .string()
      .trim()
      .min(
        1,
        'Technology name cannot be empty.'
      )
      .max(150)
  )
  .optional()
  .default([]);


/**
 * =========================================================
 * PROJECT ID
 * =========================================================
 */

export const projectIdSchema = z.object({
  id: z.string().trim().min(1, 'Project ID is required.'),
});


/**
 * =========================================================
 * PROJECT LIST
 * =========================================================
 *
 * GET /api/v1/projects
 */

export const projectListSchema = z.object({
  /**
   * Organization
   */
  organizationId: objectIdSchema.optional(),

  /**
   * Pagination
   */
  page: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .default(20),

  /**
   * Search
   */
  search: z
    .string()
    .trim()
    .max(150)
    .optional(),

  /**
   * Filters
   */
  clientId: objectIdSchema.optional(),

  projectCategory: z
    .string()
    .trim()
    .max(100)
    .optional(),

  status: z
    .string()
    .trim()
    .max(50)
    .optional(),

  projectHealth: z
    .string()
    .trim()
    .max(50)
    .optional(),

  priority: z
    .string()
    .trim()
    .max(50)
    .optional(),

  projectManagerId: objectIdSchema.optional(),

  /**
   * Sorting
   */
  sortBy: z
    .enum([
      'projectCode',
      'projectName',
      'clientId',
      'projectCategory',
      'startDate',
      'targetCompletion',
      'status',
      'projectHealth',
      'priority',
      'createdAt',
      'updatedAt',
    ])
    .optional()
    .default('createdAt'),

  sortOrder: z
    .enum([
      'asc',
      'desc',
    ])
    .optional()
    .default('desc'),
});


/**
 * =========================================================
 * CREATE PROJECT
 * =========================================================
 *
 * BRD PRJ-002
 *
 * Identity
 * Ownership
 * Timeline
 * Commercial
 * Technology
 * Governance
 */

export const createProjectSchema = z
  .object({
    /**
     * -----------------------------------------------------
     * ORGANIZATION
     * -----------------------------------------------------
     */
    organizationId: objectIdSchema.optional(),

    /**
     * -----------------------------------------------------
     * IDENTITY
     * -----------------------------------------------------
     */

    clientId: nullableObjectId,

    projectName: z
      .string()
      .trim()
      .min(
        2,
        'Project name must contain at least 2 characters.'
      )
      .max(250),

    projectCode: z
      .string()
      .trim()
      .max(60)
      .transform((value) =>
        value.toUpperCase()
      )
      .optional()
      .or(z.literal('')),

    projectCategory: z
      .string()
      .trim()
      .min(
        1,
        'Project category is required.'
      )
      .max(100),

    customCategory: nullableString(150),

    description: nullableString(5000),

    /**
     * -----------------------------------------------------
     * OWNERSHIP
     * -----------------------------------------------------
     */

    projectManagerId: nullableObjectId,

    technicalLeadId: nullableObjectId,

    qaLeadId: nullableObjectId,

    businessAnalystId: nullableObjectId,

    deliveryHeadId: nullableObjectId,

    /**
     * -----------------------------------------------------
     * TIMELINE
     * -----------------------------------------------------
     */

    startDate: nullableDate,

    targetCompletion: nullableDate,

    actualCompletion: nullableDate,

    targetRelease: nullableDate,

    /**
     * -----------------------------------------------------
     * COMMERCIAL
     * -----------------------------------------------------
     */

    contractType: nullableString(100),

    contractValue:
      nullableNonNegativeNumber,

    budget:
      nullableNonNegativeNumber,

    currency: z
      .string()
      .trim()
      .toUpperCase()
      .length(
        3,
        'Currency must be a valid 3-character code.'
      )
      .optional()
      .default('INR'),

    billingType: nullableString(100),

    advanceAmount:
      nullableNonNegativeNumber,

    estimatedHours:
      nullableNonNegativeNumber,

    warranty: z
      .unknown()
      .nullable()
      .optional(),

    amc: z
      .unknown()
      .nullable()
      .optional(),

    /**
     * -----------------------------------------------------
     * TECHNOLOGY
     * -----------------------------------------------------
     */

    frontend: nullableString(150),

    backend: nullableString(150),

    database: nullableString(150),

    cloud: nullableString(150),

    repository: nullableString(500),

    technology:
      technologyArraySchema,

    /**
     * -----------------------------------------------------
     * GOVERNANCE
     * -----------------------------------------------------
     */

    priority: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    riskLevel: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    confidentialityLevel: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    status: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    projectHealth: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    approvalWorkflowId:
      nullableObjectId,
  })
  .superRefine((data, ctx) => {

    /**
     * Target completion cannot be
     * before start date.
     */
    if (
      data.startDate &&
      data.targetCompletion &&
      new Date(data.targetCompletion) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'targetCompletion',
        ],
        message:
          'Target completion cannot be before project start date.',
      });
    }

    /**
     * Actual completion cannot be
     * before start date.
     */
    if (
      data.startDate &&
      data.actualCompletion &&
      new Date(data.actualCompletion) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'actualCompletion',
        ],
        message:
          'Actual completion cannot be before project start date.',
      });
    }

    /**
     * Target release cannot be
     * before start date.
     */
    if (
      data.startDate &&
      data.targetRelease &&
      new Date(data.targetRelease) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'targetRelease',
        ],
        message:
          'Target release cannot be before project start date.',
      });
    }

    /**
     * Custom category validation.
     */
    if (
      data.projectCategory === 'CUSTOM' &&
      !data.customCategory
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'customCategory',
        ],
        message:
          'Custom category is required when project category is CUSTOM.',
      });
    }
  });


/**
 * =========================================================
 * UPDATE PROJECT
 * =========================================================
 *
 * PATCH /api/v1/projects/:id
 *
 * IMPORTANT:
 * This is intentionally defined separately instead of:
 *
 * createProjectSchema.omit(...)
 *
 * because createProjectSchema contains superRefine()
 * and Zod v4 does not allow omit() on refined objects.
 */

export const updateProjectSchema = z
  .object({

    /**
     * -----------------------------------------------------
     * IDENTITY
     * -----------------------------------------------------
     */

    clientId:
      nullableObjectId,

    projectName:
      z
        .string()
        .trim()
        .min(
          2,
          'Project name must contain at least 2 characters.'
        )
        .max(250)
        .optional(),

    projectCode:
      z
        .string()
        .trim()
        .min(
          5,
          'Project code must contain at least 5 characters.'
        )
        .max(60)
        .transform((value) =>
          value.toUpperCase()
        )
        .optional(),

    projectCategory:
      z
        .string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    customCategory:
      nullableString(150),

    description:
      nullableString(5000),

    /**
     * -----------------------------------------------------
     * OWNERSHIP
     * -----------------------------------------------------
     */

    projectManagerId:
      nullableObjectId,

    technicalLeadId:
      nullableObjectId,

    qaLeadId:
      nullableObjectId,

    businessAnalystId:
      nullableObjectId,

    deliveryHeadId:
      nullableObjectId,

    /**
     * -----------------------------------------------------
     * TIMELINE
     * -----------------------------------------------------
     */

    startDate:
      nullableDate,

    targetCompletion:
      nullableDate,

    actualCompletion:
      nullableDate,

    targetRelease:
      nullableDate,

    /**
     * -----------------------------------------------------
     * COMMERCIAL
     * -----------------------------------------------------
     */

    contractType:
      nullableString(100),

    contractValue:
      nullableNonNegativeNumber,

    budget:
      nullableNonNegativeNumber,

    currency:
      z
        .string()
        .trim()
        .toUpperCase()
        .length(
          3,
          'Currency must be a valid 3-character code.'
        )
        .optional(),

    billingType:
      nullableString(100),

    advanceAmount:
      nullableNonNegativeNumber,

    estimatedHours:
      nullableNonNegativeNumber,

    warranty:
      z
        .unknown()
        .nullable()
        .optional(),

    amc:
      z
        .unknown()
        .nullable()
        .optional(),

    /**
     * -----------------------------------------------------
     * TECHNOLOGY
     * -----------------------------------------------------
     */

    frontend:
      nullableString(150),

    backend:
      nullableString(150),

    database:
      nullableString(150),

    cloud:
      nullableString(150),

    repository:
      nullableString(500),

    technology:
      technologyArraySchema,

    /**
     * -----------------------------------------------------
     * GOVERNANCE
     * -----------------------------------------------------
     */

    priority:
      z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional(),

    riskLevel:
      z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional(),

    confidentialityLevel:
      z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional(),

    status:
      z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional(),

    projectHealth:
      z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional(),

    approvalWorkflowId:
      nullableObjectId,
  })
  .superRefine((data, ctx) => {

    /**
     * Target completion validation
     */
    if (
      data.startDate &&
      data.targetCompletion &&
      new Date(data.targetCompletion) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'targetCompletion',
        ],
        message:
          'Target completion cannot be before project start date.',
      });
    }

    /**
     * Actual completion validation
     */
    if (
      data.startDate &&
      data.actualCompletion &&
      new Date(data.actualCompletion) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'actualCompletion',
        ],
        message:
          'Actual completion cannot be before project start date.',
      });
    }

    /**
     * Target release validation
     */
    if (
      data.startDate &&
      data.targetRelease &&
      new Date(data.targetRelease) <
        new Date(data.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'targetRelease',
        ],
        message:
          'Target release cannot be before project start date.',
      });
    }

    /**
     * Custom category validation
     */
    if (
      data.projectCategory === 'CUSTOM' &&
      data.customCategory === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          'customCategory',
        ],
        message:
          'Custom category is required when project category is CUSTOM.',
      });
    }
  });


/**
 * =========================================================
 * PROJECT STATUS UPDATE
 * =========================================================
 *
 * PATCH /api/v1/projects/:id/status
 */

export const projectStatusUpdateSchema =
  z.object({
    status: z
      .string()
      .trim()
      .min(
        1,
        'Project status is required.'
      )
      .max(50),
  });


/**
 * =========================================================
 * PROJECT HEALTH UPDATE
 * =========================================================
 *
 * PATCH /api/v1/projects/:id/health
 */

export const projectHealthUpdateSchema =
  z.object({
    projectHealth: z
      .string()
      .trim()
      .min(
        1,
        'Project health is required.'
      )
      .max(50),
  });


/**
 * =========================================================
 * PROJECT PRIORITY UPDATE
 * =========================================================
 *
 * PATCH /api/v1/projects/:id/priority
 */

export const projectPriorityUpdateSchema =
  z.object({
    priority: z
      .string()
      .trim()
      .min(
        1,
        'Project priority is required.'
      )
      .max(50),
  });