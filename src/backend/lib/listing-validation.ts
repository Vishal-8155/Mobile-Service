import { ProductCondition } from "@prisma/client";
import { z } from "zod";
import { isValidImeiLuhn } from "./imei";
import { normalizeMemorySpec } from "./validation";

export const listingSchema = z.object({
  brandId: z.string().min(1, "Brand is required"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  modelName: z.string().trim().min(1, "Model number is required").max(100),
  ram: z
    .string()
    .trim()
    .min(1, "RAM is required")
    .max(30)
    .transform(normalizeMemorySpec),
  storage: z
    .string()
    .trim()
    .min(1, "Storage is required")
    .max(30)
    .transform(normalizeMemorySpec),
  networkType: z.enum(["3G", "4G", "5G"]).default("5G"),
  usageDuration: z.string().trim().min(1, "Phone usage duration is required").max(60),
  buyingDate: z.string().trim().optional().nullable(),
  manufacturingDate: z.string().trim().optional().nullable(),
  hasBilling: z.boolean().default(false),
  billNumber: z.string().trim().max(80).optional().nullable(),
  billingPhoto: z.string().trim().optional().nullable(),
  imei: z
    .string()
    .trim()
    .refine((v) => !v || isValidImeiLuhn(v), "Enter a valid 15-digit IMEI")
    .optional(),
  price: z.coerce
    .number()
    .int()
    .min(500, "Price must be at least ₹500")
    .max(500000, "Price cannot exceed ₹5,00,000"),
  condition: z.nativeEnum(ProductCondition),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(3000)
    .refine(
      (val) =>
        !/(?:\+91[\s-]?)?[6-9]\d{9}/.test(val) &&
        !/https?:\/\//i.test(val) &&
        !/[a-z0-9._-]+@(?:upi|ybl|okhdfcbank|okicici|oksbi|axl|ibl)/i.test(val),
      "Description must not contain phone numbers, UPI IDs, or external links"
    ),
  specifications: z.string().trim().max(3000).optional().nullable(),
  portalPin: z.string().trim().optional(),
  images: z
    .array(z.string().trim().min(1))
    .min(1, "At least 1 image is required")
    .max(10, "Maximum 10 images allowed"),
  videos: z
    .array(z.string().trim())
    .transform((arr) => arr.filter(Boolean))
    .pipe(z.array(z.string().min(1)).max(2, "Maximum 2 videos allowed"))
    .optional()
    .default([]),
});
