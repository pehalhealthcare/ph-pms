import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId.'
  );

const organizationIdSchema = objectIdSchema;

const projectIdSchema = objectIdSchema;

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Milestone name is required.')
  .max(200, 'Milestone name cannot exceed 200 characters.');

const weightSchema = z
  .coerce
  .number()
  .min(0, 'Milestone weight cannot be less than 0.')
  .max(100, 'Milestone weight cannot exceed 100.');


/**
 * Milestone ID
 *
 * Used for:
 * GET    /milestones/:id
 * PATCH  /milestones/:id
 * DELETE /milestones/:id
 */
export const milestoneIdSchema = z.object({
  id: z.string().trim().min(1, 'Milestone identifier is required.'),
});


/**
 * List Milestones
 *
 * Used for:
 * GET /api/v1/milestones
 */
export const milestoneListSchema = z.object({
  organizationId: organizationIdSchema.optional(),

  projectId: projectIdSchema.optional(),

  search: z
    .string()
    .trim()
    .max(200)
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
      'name',
      'weight',
      'createdAt',
      'updatedAt',
    ])
    .optional()
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('asc'),
});


/**
 * Create Milestone
 *
 * Required:
 * - Organization
 * - Project
 * - Name
 * - Weight
 */
export const createMilestoneSchema = z.object({
  organizationId: organizationIdSchema.optional(),

  projectId: projectIdSchema,

  name: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).optional(),

  milestoneCode: z.string().trim().max(60).optional(),
  weight: weightSchema.optional().default(10),

  description: z.string().trim().max(10000).optional(),
  status: z.string().trim().max(50).optional(),
  priority: z.string().trim().max(50).optional(),
  type: z.string().trim().max(100).optional(),
  module: z.string().trim().max(200).optional(),
  progress: z.coerce.number().min(0).max(100).optional(),

  startDate: z.any().optional(),
  plannedStart: z.any().optional(),
  dueDate: z.any().optional(),
  plannedEnd: z.any().optional(),
  completedAt: z.any().optional(),
  actualEnd: z.any().optional(),

  budget: z.coerce.number().optional(),
  ownerId: objectIdSchema.nullable().optional(),
  owner: z.any().optional(),
  ownerName: z.string().trim().max(200).optional(),

  businessObjective: z.string().trim().max(10000).optional(),
  acceptanceCriteria: z.string().trim().max(10000).optional(),
  businessRules: z.string().trim().max(10000).optional(),
  dependencies: z.string().trim().max(10000).optional(),
  requestedBy: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(10000).optional(),
}).refine(
  (data) => Boolean(data.name || data.title),
  {
    message: 'Milestone name or title is required.',
    path: ['name'],
  }
);


/**
 * Update Milestone
 *
 * Project cannot be changed after creation.
 * At least one editable field is required.
 */
export const updateMilestoneSchema = z
  .object({
    organizationId: organizationIdSchema.optional(),

    name: z.string().trim().optional(),
    title: z.string().trim().optional(),
    milestoneCode: z.string().trim().optional(),
    weight: weightSchema.optional(),
    description: z.string().trim().optional(),
    status: z.string().trim().optional(),
    priority: z.string().trim().optional(),
    type: z.string().trim().optional(),
    module: z.string().trim().optional(),
    progress: z.coerce.number().min(0).max(100).optional(),

    startDate: z.any().optional(),
    plannedStart: z.any().optional(),
    dueDate: z.any().optional(),
    plannedEnd: z.any().optional(),
    completedAt: z.any().optional(),
    actualEnd: z.any().optional(),

    budget: z.coerce.number().optional(),
    ownerId: objectIdSchema.nullable().optional(),
    ownerName: z.string().trim().optional(),
    businessObjective: z.string().trim().optional(),
    acceptanceCriteria: z.string().trim().optional(),
    businessRules: z.string().trim().optional(),
    dependencies: z.string().trim().optional(),
    requestedBy: z.string().trim().optional(),
    notes: z.string().trim().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.title !== undefined ||
      data.weight !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.progress !== undefined ||
      data.dueDate !== undefined ||
      data.plannedEnd !== undefined ||
      data.startDate !== undefined ||
      data.completedAt !== undefined ||
      data.ownerName !== undefined ||
      data.businessObjective !== undefined ||
      data.acceptanceCriteria !== undefined,
    {
      message:
        'At least one milestone field is required for update.',
      path: ['name'],
    }
  );


/**
 * Project-scoped milestone query
 *
 * Useful for:
 * GET /projects/:projectId/milestones
 */
export const milestoneProjectSchema = z.object({
  organizationId: organizationIdSchema,

  projectId: projectIdSchema,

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
      'name',
      'weight',
      'createdAt',
      'updatedAt',
    ])
    .optional()
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('asc'),
});