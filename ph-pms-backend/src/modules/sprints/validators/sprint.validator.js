import { z } from 'zod';

import {
  SPRINT_STATUS_VALUES,
} from '../constants/sprint.constants.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId'
  );

const dateSchema = z.coerce.date();

export const sprintIdSchema = z.object({
  id: z.string().trim().min(1),
});

export const sprintListSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema.optional(),

  milestoneId: objectIdSchema.optional(),

  status: z
    .enum(SPRINT_STATUS_VALUES)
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
      'name',
      'startDate',
      'endDate',
      'status',
      'createdAt',
      'updatedAt',
    ])
    .default('startDate'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

export const createSprintSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    projectId: objectIdSchema,

    milestoneId: objectIdSchema.optional().nullable(),

    sprintCode: z
      .string()
      .trim()
      .max(50)
      .optional(),

    name: z
      .string()
      .trim()
      .min(1)
      .max(200),

    goal: z
      .string()
      .trim()
      .max(5000)
      .optional()
      .default(''),

    startDate: dateSchema,

    endDate: dateSchema,

    status: z
      .enum(SPRINT_STATUS_VALUES)
      .default('PLANNED'),

    capacity: z.coerce
      .number()
      .optional()
      .default(40),

    plannedStoryPoints: z.coerce
      .number()
      .optional()
      .default(0),

    completedStoryPoints: z.coerce
      .number()
      .optional()
      .default(0),

    velocity: z.coerce
      .number()
      .optional()
      .default(0),

    priority: z
      .string()
      .trim()
      .optional()
      .default('Medium'),

    ownerId: objectIdSchema.optional().nullable(),
    ownerName: z.string().trim().max(200).optional().default(''),
    type: z.string().trim().max(100).optional().default('Development'),
    category: z.string().trim().max(100).optional().default('Feature Development'),
    businessValue: z.string().trim().max(50).optional().default('High'),
    description: z.string().trim().max(5000).optional().default(''),
    outcomes: z.string().trim().max(5000).optional().default(''),
    definitionOfDone: z.string().trim().max(5000).optional().default(''),
    tags: z.array(z.string()).optional().default([]),
    progress: z.coerce.number().min(0).max(100).optional().default(0),
    durationDays: z.coerce.number().min(1).optional().default(14),
    sprintColor: z.string().trim().max(30).optional().default('#2563EB'),
  })
  .refine(
    (data) => data.endDate >= data.startDate,
    {
      message:
        'End date cannot be before start date.',
      path: ['endDate'],
    }
  );

export const updateSprintSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    milestoneId: objectIdSchema.optional().nullable(),

    sprintCode: z
      .string()
      .trim()
      .max(50)
      .optional(),

    name: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .optional(),

    goal: z
      .string()
      .trim()
      .max(5000)
      .optional(),

    startDate: dateSchema.optional(),

    endDate: dateSchema.optional(),

    status: z
      .enum(SPRINT_STATUS_VALUES)
      .optional(),

    capacity: z.coerce
      .number()
      .optional(),

    plannedStoryPoints: z.coerce
      .number()
      .optional(),

    completedStoryPoints: z.coerce
      .number()
      .optional(),

    velocity: z.coerce
      .number()
      .optional(),

    priority: z
      .string()
      .trim()
      .optional(),

    ownerId: objectIdSchema.optional().nullable(),
    ownerName: z.string().trim().max(200).optional(),
    type: z.string().trim().max(100).optional(),
    category: z.string().trim().max(100).optional(),
    businessValue: z.string().trim().max(50).optional(),
    description: z.string().trim().max(5000).optional(),
    outcomes: z.string().trim().max(5000).optional(),
    definitionOfDone: z.string().trim().max(5000).optional(),
    tags: z.array(z.string()).optional(),
    progress: z.coerce.number().min(0).max(100).optional(),
    durationDays: z.coerce.number().min(1).optional(),
    sprintColor: z.string().trim().max(30).optional(),

    retrospective: z.any().optional(),

    review: z.any().optional(),

    planning: z.any().optional(),
  });

export const updateSprintStatusSchema = z.object({
  organizationId: objectIdSchema.optional(),

  status: z.enum(SPRINT_STATUS_VALUES),
});

export const sprintProjectSchema = z.object({
  organizationId: objectIdSchema,

  projectId: objectIdSchema,
});