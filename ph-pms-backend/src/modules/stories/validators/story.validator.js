import { z } from 'zod';

import {
  STORY_STATUS_VALUES,
  STORY_PRIORITY_VALUES,
} from '../constants/story.constants.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId'
  );

const acceptanceCriteriaSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1)
      .max(2000)
  )
  .default([]);

export const storyIdSchema = z.object({
  id: objectIdSchema,
});

export const storyListSchema = z.object({
  organizationId: objectIdSchema,

  projectId: objectIdSchema.optional(),

  milestoneId: objectIdSchema.optional(),

  sprintId: objectIdSchema.optional(),

  requirementId: objectIdSchema.optional(),

  ownerId: objectIdSchema.optional(),

  status: z
    .enum(STORY_STATUS_VALUES)
    .optional(),

  priority: z
    .enum(STORY_PRIORITY_VALUES)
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
      'storyId',
      'title',
      'priority',
      'status',
      'storyPoints',
      'createdAt',
      'updatedAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

export const createStorySchema = z.object({
  organizationId: objectIdSchema,

  projectId: objectIdSchema,

  milestoneId: objectIdSchema,

  sprintId: objectIdSchema,

  requirementId: objectIdSchema,

  storyId: z
    .string()
    .trim()
    .min(1)
    .max(100),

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

  acceptanceCriteria:
    acceptanceCriteriaSchema,

  priority: z.enum(STORY_PRIORITY_VALUES),

  storyPoints: z
    .coerce
    .number()
    .min(0)
    .nullable()
    .default(null),

  status: z
    .enum(STORY_STATUS_VALUES)
    .default('BACKLOG'),

  ownerId: objectIdSchema,
});

export const updateStorySchema = z
  .object({
    organizationId: objectIdSchema,

    milestoneId: objectIdSchema.optional(),

    sprintId: objectIdSchema.optional(),

    requirementId: objectIdSchema.optional(),

    title: z
      .string()
      .trim()
      .min(1)
      .max(250)
      .optional(),

    description: z
      .string()
      .trim()
      .min(1)
      .max(10000)
      .optional(),

    acceptanceCriteria:
      acceptanceCriteriaSchema.optional(),

    priority: z
      .enum(STORY_PRIORITY_VALUES)
      .optional(),

    storyPoints: z
      .coerce
      .number()
      .min(0)
      .nullable()
      .optional(),

    ownerId: objectIdSchema.optional(),
  })
  .refine(
    (data) =>
      Object.keys(data).some(
        (key) => key !== 'organizationId'
      ),
    {
      message:
        'At least one field is required for update.',
    }
  );

export const updateStoryStatusSchema = z.object({
  organizationId: objectIdSchema,

  status: z.enum(STORY_STATUS_VALUES),
});