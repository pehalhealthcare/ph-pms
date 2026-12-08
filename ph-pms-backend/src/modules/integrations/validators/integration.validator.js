import { z } from "zod";

const safeKeySchema = z.string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{1,59}$/, "Invalid integration key.");

export const integrationKeyParamsSchema = z.object({
  key: safeKeySchema,
}).strict();

export const saveIntegrationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  enabled: z.boolean(),
  publicConfig: z.record(z.string(), z.unknown()).default({}),
  secrets: z.record(z.string(), z.string().max(4000)).default({}),
}).strict().superRefine((value, ctx) => {
  const serialized = JSON.stringify(value.publicConfig ?? {});
  if (serialized.length > 12000) {
    ctx.addIssue({
      code: "custom",
      path: ["publicConfig"],
      message: "Public configuration is too large.",
    });
  }

  for (const [key, secret] of Object.entries(value.secrets ?? {})) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,59}$/.test(key)) {
      ctx.addIssue({
        code: "custom",
        path: ["secrets", key],
        message: "Invalid secret field name.",
      });
    }
    if (secret.length > 4000) {
      ctx.addIssue({
        code: "custom",
        path: ["secrets", key],
        message: "Secret is too long.",
      });
    }
  }
});

export const integrationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict();