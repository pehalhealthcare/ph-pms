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

export const departmentIdSchema = z.object({
  id: objectIdSchema,
});

export const departmentListSchema = z.object({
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

  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'ARCHIVED',
    ])
    .optional(),

  type: z
    .enum([
      'FUNCTIONAL',
      'BUSINESS_UNIT',
      'SUPPORT',
      'TECHNICAL',
    ])
    .optional(),

  parentDepartmentId: nullableObjectId,

  sortBy: z
    .enum([
      'name',
      'code',
      'displayOrder',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('displayOrder'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

export const createDepartmentSchema = z.object({
  organizationId: objectIdSchema,

  name: z
    .string()
    .trim()
    .min(2)
    .max(150),

  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Department code may contain only letters, numbers, underscore and hyphen.'
    ),

  description: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),

  type: z
    .enum([
      'FUNCTIONAL',
      'BUSINESS_UNIT',
      'SUPPORT',
      'TECHNICAL',
    ])
    .default('FUNCTIONAL'),

  parentDepartmentId: nullableObjectId,

  headEmployeeId: nullableObjectId,

  displayOrder: z
    .number()
    .int()
    .min(0)
    .optional(),

  metadata: z
    .record(z.string(), z.any())
    .optional(),
});

export const updateDepartmentSchema =
  createDepartmentSchema
    .omit({
      organizationId: true,
    })
    .partial();

export const departmentStatusSchema = z.object({
  status: z.enum([
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED',
  ]),
});