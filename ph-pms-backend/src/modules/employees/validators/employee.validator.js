import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/* Reusable Schemas                                                           */
/* -------------------------------------------------------------------------- */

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

const nullableString = (max = 255) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional();

const emailSchema = z
  .string()
  .trim()
  .email('Invalid email address.')
  .max(150);

const dateSchema = z.coerce.date();

/* -------------------------------------------------------------------------- */
/* Employee ID                                                                */
/* -------------------------------------------------------------------------- */

export const employeeIdSchema = z.object({
  id: objectIdSchema,
});

/* -------------------------------------------------------------------------- */
/* Employee List                                                              */
/* -------------------------------------------------------------------------- */

export const employeeListSchema = z.object({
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

  departmentId: nullableObjectId,

  designationId: nullableObjectId,

  teamId: nullableObjectId,

  reportingManagerId: nullableObjectId,

  employeeType: z
    .enum([
      'FULL_TIME',
      'PART_TIME',
      'CONTRACT',
      'FREELANCER',
      'INTERN',
      'CONSULTANT',
    ])
    .optional(),

  employmentMode: z
    .enum([
      'OFFICE',
      'REMOTE',
      'HYBRID',
    ])
    .optional(),

  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'ON_LEAVE',
      'SUSPENDED',
      'TERMINATED',
      'RESIGNED',
    ])
    .optional(),

  sortBy: z
    .enum([
      'employeeCode',
      'firstName',
      'lastName',
      'joiningDate',
      'createdAt',
      'updatedAt',
      'status',
    ])
    .default('firstName'),

  sortOrder: z
    .enum(['asc', 'desc'])
    .default('asc'),
});

/* -------------------------------------------------------------------------- */
/* Emergency Contact                                                          */
/* -------------------------------------------------------------------------- */

const emergencyContactSchema = z.object({
  name: nullableString(150),

  relationship: nullableString(100),

  phone: nullableString(30),
});

/* -------------------------------------------------------------------------- */
/* Employee Base Schema                                                       */
/* -------------------------------------------------------------------------- */

const employeeBaseSchema = z.object({
  organizationId: objectIdSchema,

  userId: nullableObjectId,

  employeeCode: z
    .string()
    .trim()
    .min(
      2,
      'Employee code must contain at least 2 characters.'
    )
    .max(30)
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Employee code may contain only letters, numbers, underscore and hyphen.'
    ),

  firstName: z
    .string()
    .trim()
    .min(
      1,
      'First name is required.'
    )
    .max(100),

  middleName: nullableString(100),

  lastName: nullableString(100),

  displayName: nullableString(200),

  email: emailSchema,

  personalEmail:
    emailSchema.nullable().optional(),

  phone: nullableString(30),

  alternatePhone: nullableString(30),

  avatar: nullableString(500),

  gender: z
    .enum([
      'MALE',
      'FEMALE',
      'OTHER',
      'PREFER_NOT_TO_SAY',
    ])
    .default('PREFER_NOT_TO_SAY'),

  dateOfBirth:
    dateSchema.nullable().optional(),

  joiningDate: dateSchema,

  confirmationDate:
    dateSchema.nullable().optional(),

  exitDate:
    dateSchema.nullable().optional(),

  employeeType: z
    .enum([
      'FULL_TIME',
      'PART_TIME',
      'CONTRACT',
      'FREELANCER',
      'INTERN',
      'CONSULTANT',
    ])
    .default('FULL_TIME'),

  employmentMode: z
    .enum([
      'OFFICE',
      'REMOTE',
      'HYBRID',
    ])
    .default('OFFICE'),

  departmentId: nullableObjectId,

  designationId: nullableObjectId,

  teamId: nullableObjectId,

  reportingManagerId: nullableObjectId,

  secondaryManagerId: nullableObjectId,

  workLocation: nullableString(200),

  address: nullableString(500),

  city: nullableString(100),

  state: nullableString(100),

  country: z
    .string()
    .trim()
    .min(
      2,
      'Country must contain at least 2 characters.'
    )
    .max(100)
    .default('India'),

  postalCode: nullableString(20),

  emergencyContact:
    emergencyContactSchema.optional(),

  status: z
    .enum([
      'ACTIVE',
      'INACTIVE',
      'ON_LEAVE',
      'SUSPENDED',
      'TERMINATED',
      'RESIGNED',
    ])
    .default('ACTIVE'),

  skills: z
    .array(objectIdSchema)
    .default([]),

  notes: nullableString(2000),

  metadata: z
    .record(z.string(), z.any())
    .optional(),
});

/* -------------------------------------------------------------------------- */
/* Create Employee                                                            */
/* -------------------------------------------------------------------------- */

export const createEmployeeSchema =
  employeeBaseSchema.refine(
    (data) => {
      if (!data.exitDate) {
        return true;
      }

      return (
        data.exitDate >=
        data.joiningDate
      );
    },
    {
      message:
        'Exit date cannot be before joining date.',
      path: ['exitDate'],
    }
  );

/* -------------------------------------------------------------------------- */
/* Update Employee                                                            */
/*                                                                            */
/* IMPORTANT: Do NOT call omit() on createEmployeeSchema because it contains */
/* a refinement. We derive this from the base schema instead.                 */
/* -------------------------------------------------------------------------- */

export const updateEmployeeSchema =
  employeeBaseSchema
    .omit({
      organizationId: true,
    })
    .partial()
    .refine(
      (data) => {
        /**
         * If either date is missing during PATCH,
         * service layer will validate the complete
         * employee state.
         */
        if (
          !data.exitDate ||
          !data.joiningDate
        ) {
          return true;
        }

        return (
          data.exitDate >=
          data.joiningDate
        );
      },
      {
        message:
          'Exit date cannot be before joining date.',
        path: ['exitDate'],
      }
    );

/* -------------------------------------------------------------------------- */
/* Employee Status                                                            */
/* -------------------------------------------------------------------------- */

export const employeeStatusSchema =
  z.object({
    status: z.enum([
      'ACTIVE',
      'INACTIVE',
      'ON_LEAVE',
      'SUSPENDED',
      'TERMINATED',
      'RESIGNED',
    ]),
  });