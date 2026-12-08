import { z } from 'zod';

import {
  TASK_DEPENDENCY_TYPE_VALUES,
} from '../constants/task-dependency.constants.js';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId'
  );

export const taskDependencyIdSchema = z.object({
  id: objectIdSchema,
});

export const taskDependencyListSchema =
  z.object({
    organizationId: objectIdSchema,

    projectId:
      objectIdSchema.optional(),

    taskId:
      objectIdSchema.optional(),

    dependsOnTaskId:
      objectIdSchema.optional(),

    type: z
      .enum(TASK_DEPENDENCY_TYPE_VALUES)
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
        'createdAt',
        'updatedAt',
        'type',
      ])
      .default('createdAt'),

    sortOrder: z
      .enum(['asc', 'desc'])
      .default('desc'),
  });

export const createTaskDependencySchema =
  z
    .object({
      organizationId: objectIdSchema,

      projectId: objectIdSchema,

      taskId: objectIdSchema,

      dependsOnTaskId:
        objectIdSchema,

      type: z.enum(
        TASK_DEPENDENCY_TYPE_VALUES
      ),
    })
    .refine(
      (data) =>
        data.taskId !==
        data.dependsOnTaskId,
      {
        message:
          'A task cannot depend on itself.',
        path: ['dependsOnTaskId'],
      }
    );

export const updateTaskDependencySchema =
  z.object({
    organizationId: objectIdSchema,

    type: z
      .enum(
        TASK_DEPENDENCY_TYPE_VALUES
      )
      .optional(),
  });

export const taskDependencyTaskSchema =
  z.object({
    organizationId: objectIdSchema,

    taskId: objectIdSchema,
  });