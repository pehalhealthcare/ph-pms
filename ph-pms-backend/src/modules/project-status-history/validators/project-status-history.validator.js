import { z } from 'zod';


/**
 * =========================================================
 * COMMON OBJECT ID SCHEMA
 * =========================================================
 */

const objectIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{24}$/,
    'Invalid MongoDB ObjectId.'
  );


const nullableObjectId =
  objectIdSchema
    .nullable()
    .optional();


/**
 * =========================================================
 * STATUS HISTORY ID
 * =========================================================
 */

export const projectStatusHistoryIdSchema =
  z.object({
    id: objectIdSchema,
  });


/**
 * =========================================================
 * STATUS HISTORY LIST
 * =========================================================
 *
 * GET /api/v1/project-status-history
 */
export const projectStatusHistoryListSchema =
  z.object({
    projectId:
      objectIdSchema.optional(),

    changedBy:
      objectIdSchema.optional(),

    previousStatus:
      z
        .string()
        .trim()
        .max(50)
        .optional(),

    newStatus:
      z
        .string()
        .trim()
        .max(50)
        .optional(),

    source:
      z
        .enum([
          'MANUAL',
          'SYSTEM',
          'WORKFLOW',
        ])
        .optional(),

    action:
      z
        .enum([
          'CREATED',
          'STATUS_CHANGED',
          'STATUS_RESTORED',
        ])
        .optional(),

    page:
      z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(1),

    limit:
      z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .default(20),

    sortOrder:
      z
        .enum([
          'asc',
          'desc',
        ])
        .optional()
        .default('desc'),
  });


/**
 * =========================================================
 * CREATE STATUS HISTORY
 * =========================================================
 *
 * Internal/service-level validation.
 *
 * This should NOT be exposed as unrestricted public CRUD.
 */
export const createProjectStatusHistorySchema =
  z
    .object({
      organizationId:
        objectIdSchema,

      projectId:
        objectIdSchema,

      previousStatus:
        z
          .string()
          .trim()
          .max(50)
          .nullable()
          .optional(),

      newStatus:
        z
          .string()
          .trim()
          .min(
            1,
            'New project status is required.'
          )
          .max(50),

      source:
        z
          .enum([
            'MANUAL',
            'SYSTEM',
            'WORKFLOW',
          ])
          .optional()
          .default('SYSTEM'),

      action:
        z
          .enum([
            'CREATED',
            'STATUS_CHANGED',
            'STATUS_RESTORED',
          ])
          .optional()
          .default(
            'STATUS_CHANGED'
          ),

      changedBy:
        nullableObjectId,

      reason:
        z
          .string()
          .trim()
          .max(1000)
          .nullable()
          .optional(),

      changedAt:
        z
          .string()
          .datetime({
            offset: true,
          })
          .optional(),
    })
    .superRefine(
      (data, ctx) => {

        /**
         * CREATED
         *
         * Initial project creation must not
         * have a previous status.
         */
        if (
          data.action === 'CREATED' &&
          data.previousStatus !== null &&
          data.previousStatus !== undefined
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,

            path: [
              'previousStatus',
            ],

            message:
              'Previous status must be empty when action is CREATED.',
          });
        }


        /**
         * STATUS_CHANGED
         *
         * Previous status is required.
         */
        if (
          data.action ===
            'STATUS_CHANGED' &&
          !data.previousStatus
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,

            path: [
              'previousStatus',
            ],

            message:
              'Previous status is required for a status change.',
          });
        }


        /**
         * A status transition must
         * actually change the status.
         */
        if (
          data.previousStatus &&
          data.previousStatus ===
            data.newStatus
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,

            path: [
              'newStatus',
            ],

            message:
              'New status must be different from previous status.',
          });
        }


        /**
         * CREATED action should have
         * CREATED source by default/semantics.
         */
        if (
          data.action === 'CREATED' &&
          data.source === 'MANUAL'
        ) {
          ctx.addIssue({
            code:
              z.ZodIssueCode.custom,

            path: [
              'source',
            ],

            message:
              'Initial project creation history must use SYSTEM or WORKFLOW source.',
          });
        }
      }
    );


/**
 * =========================================================
 * PROJECT HISTORY PARAMS
 * =========================================================
 *
 * GET /api/v1/projects/:projectId/status-history
 */
export const projectStatusHistoryByProjectParamsSchema =
  z.object({
    projectId:
      objectIdSchema,
  });


/**
 * =========================================================
 * PROJECT HISTORY QUERY
 * =========================================================
 *
 * GET /api/v1/projects/:projectId/status-history
 */
export const projectStatusHistoryByProjectQuerySchema =
  z.object({
    page:
      z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(1),

    limit:
      z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .default(20),

    sortOrder:
      z
        .enum([
          'asc',
          'desc',
        ])
        .optional()
        .default('desc'),
  });


/**
 * =========================================================
 * BACKWARD COMPATIBILITY
 * =========================================================
 *
 * If any existing code imports the old schema,
 * keep this export available.
 */
export const projectStatusHistoryByProjectSchema =
  z.object({
    projectId:
      objectIdSchema,

    page:
      z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(1),

    limit:
      z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .default(20),

    sortOrder:
      z
        .enum([
          'asc',
          'desc',
        ])
        .optional()
        .default('desc'),
  });