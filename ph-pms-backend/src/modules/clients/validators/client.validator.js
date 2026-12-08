import { z } from 'zod';

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid ID.'
  );

const nullableString = (max = 255) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional();

const nullableEmail = z
  .string()
  .trim()
  .email('Invalid email address.')
  .max(150)
  .nullable()
  .optional();

const addressSchema = z.object({
  line1: nullableString(250),

  line2: nullableString(250),

  city: nullableString(100),

  state: nullableString(100),

  country: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .default('India'),

  postalCode: nullableString(20),
});

const clientStatusSchema = z.enum([
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
]);

export const clientIdSchema = z.object({
  id: objectIdSchema,
});

export const clientListSchema = z.object({
  organizationId: objectIdSchema.optional(),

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

  industry: z
    .string()
    .trim()
    .max(150)
    .optional(),

  billingModel: z
    .string()
    .trim()
    .max(100)
    .optional(),

  accountManagerId: objectIdSchema.optional(),

  status: clientStatusSchema.optional(),

  sortBy: z
    .enum([
      'clientCode',
      'legalName',
      'displayName',
      'industry',
      'contractStart',
      'contractEnd',
      'billingModel',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('displayName'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

const clientBaseSchema = z.object({
  organizationId: objectIdSchema.optional(),

  clientCode: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Client ID may contain only letters, numbers, underscore and hyphen.'
    )
    .optional(),

  name: z.string().trim().max(250).optional(),

  legalName: z
    .string()
    .trim()
    .max(250)
    .optional(),

  displayName: z
    .string()
    .trim()
    .max(200)
    .optional(),

  industry: nullableString(150),

  website: nullableString(255),

  gstin: nullableString(20),

  pan: nullableString(20),

  billingAddress:
    addressSchema.nullable().optional(),

  communicationAddress:
    addressSchema.nullable().optional(),

  primaryContactId:
    objectIdSchema.nullable().optional(),

  email: nullableEmail,

  phone: nullableString(30),

  whatsapp: nullableString(30),

  logo: z.string().nullable().optional(),

  accountManagerId:
    objectIdSchema.nullable().optional(),

  contractStart:
    z.coerce.date().nullable().optional(),

  contractEnd:
    z.coerce.date().nullable().optional(),

  sla: z
    .any()
    .nullable()
    .optional(),

  billingModel: nullableString(100),

  status: clientStatusSchema
    .default('ACTIVE'),

  notes: nullableString(5000),
});

export const createClientSchema =
  clientBaseSchema.refine(
    (data) => {
      if (
        !data.contractStart ||
        !data.contractEnd
      ) {
        return true;
      }

      return (
        data.contractEnd >=
        data.contractStart
      );
    },
    {
      message:
        'Contract end cannot be before contract start.',
      path: ['contractEnd'],
    }
  );

export const updateClientSchema =
  clientBaseSchema
    .omit({
      organizationId: true,
    })
    .partial()
    .refine(
      (data) => {
        if (
          !data.contractStart ||
          !data.contractEnd
        ) {
          return true;
        }

        return (
          data.contractEnd >=
          data.contractStart
        );
      },
      {
        message:
          'Contract end cannot be before contract start.',
        path: ['contractEnd'],
      }
    );

export const clientStatusUpdateSchema =
  z.object({
    status: clientStatusSchema,
  });