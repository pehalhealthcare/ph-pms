import { z } from 'zod';

import {
  REQUIREMENT_STATUS_VALUES,
  REQUIREMENT_SOURCE_TYPE_VALUES,
} from '../constants/requirement.constants.js';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const acceptanceCriteriaSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Acceptance criteria cannot be empty')
      .max(2000)
  )
  .default([]);

const objectIdArraySchema = z
  .array(objectIdSchema)
  .default([]);

const baseFields = {
  organizationId: objectIdSchema.optional(),
  projectId: z.string().trim().min(1, 'Project is required'),
  brdId: z.string().trim().min(1, 'BRD is required'),

  requirementId: z
    .string()
    .trim()
    .max(100)
    .optional(),

  type: z
    .string()
    .trim()
    .max(100)
    .default('Functional'),

  module: z
    .string()
    .trim()
    .max(150)
    .default('General'),

  title: z
    .string()
    .trim()
    .min(1)
    .max(250),

  description: z
    .string()
    .trim()
    .min(1)
    .max(10000),

  businessRule: z
    .string()
    .trim()
    .max(10000)
    .default('Standard compliance and business validation rules apply.'),

  priority: z
    .string()
    .trim()
    .max(50)
    .default('MEDIUM'),

  acceptanceCriteria: acceptanceCriteriaSchema,

  dependencies: objectIdArraySchema,

  attachments: objectIdArraySchema,

  requesterId: objectIdSchema.optional(),

  ownerId: objectIdSchema.optional(),

  baId: objectIdSchema.optional(),

  status: z.enum(REQUIREMENT_STATUS_VALUES).default('REVIEW'),

  version: z
    .string()
    .trim()
    .max(50)
    .default('1.0'),

  approvalStatus: z
    .string()
    .trim()
    .max(100)
    .default('PENDING'),

  source: z
    .string()
    .trim()
    .max(100)
    .default('CLIENT'),

  clientInternal: z.enum(REQUIREMENT_SOURCE_TYPE_VALUES).default('CLIENT'),

  businessImpact: z
    .string()
    .trim()
    .max(5000)
    .default('High operational and delivery impact.'),

  relatedTasks: objectIdArraySchema,

  relatedBugs: objectIdArraySchema,

  relatedCR: objectIdArraySchema,
};

export const requirementIdSchema = z.object({
  id: z.string().trim().min(1, 'Requirement ID is required.'),
});

export const requirementListSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema.optional(),

  brdId: objectIdSchema.optional(),

  status: z.enum(REQUIREMENT_STATUS_VALUES).optional(),

  type: z.string().trim().optional(),

  module: z.string().trim().optional(),

  priority: z.string().trim().optional(),

  ownerId: objectIdSchema.optional(),

  requesterId: objectIdSchema.optional(),

  clientInternal: z
    .enum(REQUIREMENT_SOURCE_TYPE_VALUES)
    .optional(),

  search: z
    .string()
    .trim()
    .max(200)
    .optional(),

  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  sortBy: z
    .enum([
      'requirementId',
      'title',
      'module',
      'priority',
      'status',
      'version',
      'createdAt',
      'updatedAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

export const createRequirementSchema = z.object({
  ...baseFields,
});

export const updateRequirementSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    type: baseFields.type.optional(),

    module: baseFields.module.optional(),

    title: baseFields.title.optional(),

    description: baseFields.description.optional(),

    businessRule: baseFields.businessRule.optional(),

    priority: baseFields.priority.optional(),

    acceptanceCriteria: acceptanceCriteriaSchema.optional(),

    dependencies: objectIdArraySchema.optional(),

    attachments: objectIdArraySchema.optional(),

    requesterId: baseFields.requesterId.optional(),

    ownerId: baseFields.ownerId.optional(),

    baId: baseFields.baId.optional(),

    version: baseFields.version.optional(),

    approvalStatus: baseFields.approvalStatus.optional(),

    source: baseFields.source.optional(),

    clientInternal: baseFields.clientInternal.optional(),

    businessImpact: baseFields.businessImpact.optional(),

    relatedTasks: objectIdArraySchema.optional(),

    relatedBugs: objectIdArraySchema.optional(),

    relatedCR: objectIdArraySchema.optional(),
  })
  .refine(
    (data) =>
      Object.keys(data).some(
        (key) => key !== 'organizationId'
      ),
    {
      message: 'At least one field is required for update',
    }
  );

export const updateRequirementStatusSchema = z.object({
  organizationId: objectIdSchema.optional(),

  status: z.enum(REQUIREMENT_STATUS_VALUES),
});

export const requirementProjectSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema,
});

export const requirementTraceabilitySchema = z.object({
  organizationId: objectIdSchema.optional(),
});