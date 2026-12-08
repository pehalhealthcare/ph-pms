import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid ID.'
  );

const nullableObjectId = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid ID.'
  )
  .nullable()
  .optional();

export const teamIdSchema = z.object({
  id: objectIdSchema,
});

export const teamListSchema = z.object({
  organizationId: objectIdSchema,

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

  search: z
    .string()
    .trim()
    .max(100)
    .optional(),

  departmentId: nullableObjectId,

  type: z
    .enum([
      'DEVELOPMENT',
      'QA',
      'DESIGN',
      'DEVOPS',
      'MANAGEMENT',
      'SALES',
      'SUPPORT',
      'CROSS_FUNCTIONAL',
      'OTHER',
    ])
    .optional(),

  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'ARCHIVED',
    ])
    .optional(),

  teamLeadEmployeeId: nullableObjectId,

  sortBy: z
    .enum([
      'name',
      'code',
      'displayOrder',
      'type',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('displayOrder'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

export const createTeamSchema = z.object({
  organizationId: objectIdSchema,

  departmentId: nullableObjectId,

  name: z
    .string()
    .trim()
    .min(
      2,
      'Team name must contain at least 2 characters.'
    )
    .max(150),

  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Team code may contain only letters, numbers, underscore and hyphen.'
    ),

  description: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),

  type: z
    .enum([
      'DEVELOPMENT',
      'QA',
      'DESIGN',
      'DEVOPS',
      'MANAGEMENT',
      'SALES',
      'SUPPORT',
      'CROSS_FUNCTIONAL',
      'OTHER',
    ])
    .default('OTHER'),

  teamLeadEmployeeId: nullableObjectId,

  displayOrder: z
    .number()
    .int()
    .min(0)
    .optional(),

  metadata: z
    .record(z.string(), z.any())
    .optional(),
});

export const updateTeamSchema =
  createTeamSchema
    .omit({
      organizationId: true,
    })
    .partial();

export const teamStatusSchema = z.object({
  status: z.enum([
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED',
  ]),
});