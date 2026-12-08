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

export const designationIdSchema = z.object({
  id: objectIdSchema,
});

export const designationListSchema = z.object({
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

  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'ARCHIVED',
    ])
    .optional(),

  level: z
    .enum([
      'ENTRY',
      'JUNIOR',
      'MID',
      'SENIOR',
      'LEAD',
      'MANAGER',
      'SENIOR_MANAGER',
      'DIRECTOR',
      'EXECUTIVE',
    ])
    .optional(),

  sortBy: z
    .enum([
      'name',
      'code',
      'rank',
      'displayOrder',
      'level',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('displayOrder'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

export const createDesignationSchema = z.object({
  organizationId: objectIdSchema,

  departmentId: nullableObjectId,

  name: z
    .string()
    .trim()
    .min(2, 'Designation name must contain at least 2 characters.')
    .max(150),

  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Designation code may contain only letters, numbers, underscore and hyphen.'
    ),

  description: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),

  level: z
    .enum([
      'ENTRY',
      'JUNIOR',
      'MID',
      'SENIOR',
      'LEAD',
      'MANAGER',
      'SENIOR_MANAGER',
      'DIRECTOR',
      'EXECUTIVE',
    ])
    .default('MID'),

  rank: z
    .number()
    .int()
    .min(0)
    .optional(),

  displayOrder: z
    .number()
    .int()
    .min(0)
    .optional(),

  metadata: z
    .record(z.string(), z.any())
    .optional(),
});

export const updateDesignationSchema =
  createDesignationSchema
    .omit({
      organizationId: true,
    })
    .partial();

export const designationStatusSchema = z.object({
  status: z.enum([
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED',
  ]),
});