import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid ID.'
  );

export const skillIdSchema = z.object({
  id: objectIdSchema,
});

export const skillListSchema = z.object({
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

  type: z
    .enum([
      'TECHNICAL',
      'SOFT',
      'MANAGEMENT',
      'DOMAIN',
      'TOOL',
      'OTHER',
    ])
    .optional(),

  category: z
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

  sortBy: z
    .enum([
      'name',
      'code',
      'type',
      'category',
      'displayOrder',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('name'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

const skillBaseSchema = z.object({
  organizationId: objectIdSchema,

  name: z
    .string()
    .trim()
    .min(
      2,
      'Skill name must contain at least 2 characters.'
    )
    .max(150),

  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Skill code may contain only letters, numbers, underscore and hyphen.'
    ),

  description: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),

  type: z
    .enum([
      'TECHNICAL',
      'SOFT',
      'MANAGEMENT',
      'DOMAIN',
      'TOOL',
      'OTHER',
    ])
    .default('TECHNICAL'),

  category: z
    .string()
    .trim()
    .max(100)
    .nullable()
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

export const createSkillSchema =
  skillBaseSchema;

export const updateSkillSchema =
  skillBaseSchema
    .omit({
      organizationId: true,
    })
    .partial();

export const skillStatusSchema = z.object({
  status: z.enum([
    'ACTIVE',
    'INACTIVE',
    'ARCHIVED',
  ]),
});