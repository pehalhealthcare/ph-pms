import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId.'
  );

const titleSchema = z
  .string()
  .trim()
  .min(1, 'BRD title is required.')
  .max(
    200,
    'BRD title cannot exceed 200 characters.'
  );

const descriptionSchema = z
  .string()
  .trim()
  .max(
    10000,
    'BRD description cannot exceed 10000 characters.'
  )
  .nullable()
  .optional();

const versionSchema = z
  .string()
  .trim()
  .min(1, 'BRD version is required.')
  .max(
    50,
    'BRD version cannot exceed 50 characters.'
  );

const approvalStatusSchema = z
  .string()
  .trim()
  .max(
    50,
    'Approval status cannot exceed 50 characters.'
  )
  .nullable()
  .optional();

const ownerIdSchema = objectIdSchema
  .nullable()
  .optional();

export const brdIdSchema = z.object({
  id: objectIdSchema,
});

export const brdListSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema.optional(),

  search: z
    .string()
    .trim()
    .max(200)
    .optional(),

  version: z
    .string()
    .trim()
    .max(50)
    .optional(),

  ownerId: objectIdSchema.optional(),

  approvalStatus: z
    .string()
    .trim()
    .max(50)
    .optional(),

  page: z
    .coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1),

  limit: z
    .coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .default(20),

  sortBy: z
    .enum([
      'title',
      'version',
      'createdAt',
      'updatedAt',
    ])
    .optional()
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
});

export const createBrdSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema.optional(),
  projectCode: z.string().trim().optional(),
  projectName: z.string().trim().optional(),
  clientName: z.string().trim().optional(),

  brdCode: z.string().trim().max(60).optional(),
  title: titleSchema,
  description: descriptionSchema,
  version: versionSchema.optional().default('v1.0'),
  approvalStatus: approvalStatusSchema.optional().default('Draft'),
  status: approvalStatusSchema.optional(),
  ownerId: ownerIdSchema,

  brdType: z.string().trim().max(100).optional(),
  priority: z.string().trim().max(50).optional(),
  confidentiality: z.string().trim().max(50).optional(),
  businessObjectives: z.string().trim().max(10000).nullable().optional(),
  requirementsSummary: z.string().trim().max(10000).nullable().optional(),
  scope: z.any().optional(),
  deliverables: z.array(z.any()).optional(),
  stakeholders: z.array(z.any()).optional(),
  attachments: z.array(z.any()).optional(),
});

export const updateBrdSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    title: titleSchema.optional(),

    description: descriptionSchema,

    version: versionSchema.optional(),

    approvalStatus: approvalStatusSchema,

    status: z.string().trim().optional(),

    priority: z.string().trim().optional(),

    confidentiality: z.string().trim().optional(),

    businessObjectives: z.string().optional(),

    requirementsSummary: z.string().optional(),

    scope: z.any().optional(),

    deliverables: z.array(z.any()).optional(),

    stakeholders: z.array(z.any()).optional(),

    attachments: z.array(z.any()).optional(),

    ownerId: ownerIdSchema,
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.version !== undefined ||
      data.approvalStatus !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.confidentiality !== undefined ||
      data.businessObjectives !== undefined ||
      data.requirementsSummary !== undefined ||
      data.scope !== undefined ||
      data.deliverables !== undefined ||
      data.stakeholders !== undefined ||
      data.ownerId !== undefined,
    {
      message:
        'At least one BRD field is required for update.',
      path: ['title'],
    }
  );