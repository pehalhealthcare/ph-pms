import { z } from "zod";

export const bankDetailsBodySchema = z.object({
  accountHolderName: z.string().trim().min(2).max(150),
  bankName: z.string().trim().min(2).max(150),
  accountNumber: z.string().trim().min(6).max(34)
    .regex(/^[A-Za-z0-9-]+$/, "Invalid account number."),
  accountType: z.enum(["CURRENT", "SAVINGS", "OTHER"]).optional(),
  ifscCode: z.string().trim().toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code."),
  branchName: z.string().trim().max(150).optional().nullable(),
  swiftCode: z.string().trim().toUpperCase()
    .max(11).optional().nullable(),
  upiId: z.string().trim().max(100).optional().nullable(),
}).strict();