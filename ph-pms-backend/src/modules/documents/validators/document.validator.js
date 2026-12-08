import { z } from "zod";

export const documentListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  category: z.enum([
    "GENERAL", "LEGAL", "FINANCE", "HR", "CONTRACT", "POLICY", "OTHER",
  ]).optional(),
}).strict();

export const createDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.enum([
    "GENERAL", "LEGAL", "FINANCE", "HR", "CONTRACT", "POLICY", "OTHER",
  ]).default("GENERAL"),
  fileName: z.string().trim().min(1).max(255),
  fileUrl: z.string().url().max(2048).refine(
    (value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:";
      } catch {
        return false;
      }
    },
    "Document URL must use HTTPS."
  ),
  storageProvider: z.enum(["CLOUDINARY", "S3", "EXTERNAL"]).default("EXTERNAL"),
  storagePublicId: z.string().trim().max(300).optional().nullable(),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive().max(100 * 1024 * 1024),
  description: z.string().trim().max(1000).optional().nullable(),
}).strict();

export const documentIdParamsSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid document ID."),
}).strict();