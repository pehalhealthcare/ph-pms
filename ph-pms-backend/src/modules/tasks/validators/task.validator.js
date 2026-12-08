import { z } from 'zod';

import {
  TASK_STATUS_VALUES,
  TASK_PRIORITY_VALUES,
} from '../constants/task.constants.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId'
  );

const dateSchema = z.coerce.date();

export const taskIdSchema = z.object({
  id: z.string().trim().min(1),
});

export const taskListSchema = z.object({
  organizationId: objectIdSchema.optional(),

  projectId: objectIdSchema.optional(),

  milestoneId: objectIdSchema.optional(),

  sprintId: objectIdSchema.optional(),

  requirementId: objectIdSchema.optional(),

  storyId: objectIdSchema.optional(),

  assigneeId: objectIdSchema.optional(),

  status: z
    .enum(TASK_STATUS_VALUES)
    .optional(),

  priority: z
    .enum(TASK_PRIORITY_VALUES)
    .optional(),

  search: z
    .string()
    .trim()
    .max(200)
    .optional(),

  dueFrom: dateSchema.optional(),

  dueTo: dateSchema.optional(),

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
      'taskId',
      'title',
      'priority',
      'status',
      'estimatedHours',
      'actualHours',
      'dueDate',
      'createdAt',
      'updatedAt',
    ])
    .default('createdAt'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('desc'),
});

export const createTaskSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    projectId: objectIdSchema,

    milestoneId: objectIdSchema.optional().nullable(),

    sprintId: objectIdSchema.optional().nullable(),

    requirementId: objectIdSchema.optional().nullable(),

    storyId: objectIdSchema.optional().nullable(),

    taskId: z
      .string()
      .trim()
      .max(100)
      .optional(),

    title: z
      .string()
      .trim()
      .min(1)
      .max(250),

    description: z
      .string()
      .trim()
      .max(10000)
      .optional()
      .default(''),

    priority: z
      .enum(TASK_PRIORITY_VALUES)
      .optional()
      .default('MEDIUM'),

    status: z
      .enum(TASK_STATUS_VALUES)
      .optional()
      .default('BACKLOG'),

    assigneeId: objectIdSchema.optional().nullable(),

    assigneeName: z.string().trim().max(200).optional().default(''),
    reporterName: z.string().trim().max(200).optional().default(''),
    storyPoints: z.coerce.number().min(0).optional().default(0),
    progress: z.coerce.number().min(0).max(100).optional().default(0),
    category: z.string().trim().max(100).optional().default('Feature'),
    risk: z.string().trim().max(50).optional().default('Low'),
    acceptanceCriteria: z.string().trim().max(5000).optional().default(''),
    definitionOfDone: z.string().trim().max(5000).optional().default(''),
    designLink: z.string().trim().max(1000).optional().default(''),
    apiLink: z.string().trim().max(1000).optional().default(''),
    attachments: z.array(z.any()).optional().default([]),
    startDate: dateSchema.nullable().optional().default(null),

    estimatedHours: z
      .coerce
      .number()
      .min(0)
      .nullable()
      .optional()
      .default(null),

    actualHours: z
      .coerce
      .number()
      .min(0)
      .optional()
      .default(0),

    dueDate: dateSchema
      .nullable()
      .optional()
      .default(null),

    type: z.string().trim().optional().default('Task'),

    tags: z.array(z.string()).optional().default([]),

    dependencies: z.array(z.string()).optional().default([]),

    blockedBy: z.array(z.string()).optional().default([]),
  });

export const updateTaskSchema = z
  .object({
    organizationId: objectIdSchema.optional(),

    milestoneId: objectIdSchema.optional().nullable(),

    sprintId: objectIdSchema.optional().nullable(),

    requirementId: objectIdSchema.optional().nullable(),

    storyId: objectIdSchema.optional().nullable(),

    taskId: z.string().trim().max(100).optional(),

    title: z
      .string()
      .trim()
      .min(1)
      .max(250)
      .optional(),

    description: z
      .string()
      .trim()
      .max(10000)
      .optional(),

    priority: z
      .enum(TASK_PRIORITY_VALUES)
      .optional(),

    status: z
      .enum(TASK_STATUS_VALUES)
      .optional(),

    assigneeId: objectIdSchema.optional().nullable(),

    assigneeName: z.string().trim().max(200).optional(),
    reporterName: z.string().trim().max(200).optional(),
    storyPoints: z.coerce.number().min(0).optional(),
    progress: z.coerce.number().min(0).max(100).optional(),
    category: z.string().trim().max(100).optional(),
    risk: z.string().trim().max(50).optional(),
    acceptanceCriteria: z.string().trim().max(5000).optional(),
    definitionOfDone: z.string().trim().max(5000).optional(),
    designLink: z.string().trim().max(1000).optional(),
    apiLink: z.string().trim().max(1000).optional(),
    attachments: z.array(z.any()).optional(),
    startDate: dateSchema.nullable().optional(),

    estimatedHours: z
      .coerce
      .number()
      .min(0)
      .nullable()
      .optional(),

    actualHours: z
      .coerce
      .number()
      .min(0)
      .optional(),

    dueDate: dateSchema
      .nullable()
      .optional(),

    type: z.string().trim().optional(),

    tags: z.array(z.string()).optional(),

    dependencies: z.array(z.string()).optional(),

    blockedBy: z.array(z.string()).optional(),

    comments: z.array(z.any()).optional(),

    timeLogs: z.array(z.any()).optional(),
  });

export const updateTaskStatusSchema = z.object({
  organizationId: objectIdSchema.optional(),

  status: z.enum(TASK_STATUS_VALUES),
});