import { z } from 'zod';

import {
  SUBTASK_STATUS_VALUES,
  SUBTASK_PRIORITY_VALUES,
} from '../constants/subtask.constants.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId'
  );

const dateSchema = z.coerce.date();

export const subtaskIdSchema = z.object({
  id: objectIdSchema,
});

export const subtaskListSchema = z.object({
  organizationId: objectIdSchema,

  projectId: objectIdSchema.optional(),

  taskId: objectIdSchema.optional(),

  assigneeId: objectIdSchema.optional(),

  status: z
    .enum(SUBTASK_STATUS_VALUES)
    .optional(),

  priority: z
    .enum(SUBTASK_PRIORITY_VALUES)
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
      'subtaskId',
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

export const createSubtaskSchema = z.object({
  organizationId: objectIdSchema,

  projectId: objectIdSchema,

  taskId: objectIdSchema,

  subtaskId: z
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

  priority: z.enum(
    SUBTASK_PRIORITY_VALUES
  ),

  status: z
    .enum(SUBTASK_STATUS_VALUES)
    .default('TO_DO'),

  assigneeId: objectIdSchema,

  estimatedHours: z
    .coerce
    .number()
    .min(0)
    .nullable()
    .default(null),

  actualHours: z
    .coerce
    .number()
    .min(0)
    .default(0),

  dueDate: dateSchema
    .nullable()
    .default(null),
});

export const updateSubtaskSchema = z
  .object({
    organizationId: objectIdSchema,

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

    priority: z
      .enum(SUBTASK_PRIORITY_VALUES)
      .optional(),

    assigneeId: objectIdSchema.optional(),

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

export const updateSubtaskStatusSchema =
  z.object({
    organizationId: objectIdSchema,

    status: z.enum(
      SUBTASK_STATUS_VALUES
    ),
  });
  