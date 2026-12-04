import { ProductCondition } from "@prisma/client";
import { z } from "zod";

export const listingSchema = z.object({
  brandId: z.string().min(1, "Brand is required"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  modelName: z.string().trim().min(1, "Model number is required").max(100),
  ram: z.string().trim().min(1, "RAM is required").max(30),
  storage: z.string().trim().min(1, "Storage is required").max(30),
  networkType: z.enum(["4G", "5G"]).default("5G"),
  usageDuration: z.string().trim().min(1, "Phone usage duration is required").max(60),
  buyingDate: z.string().trim().optional().nullable(),
  manufacturingDate: z.string().trim().optional().nullable(),
  hasBilling: z.boolean().default(false),
  billingPhoto: z.string().trim().optional().nullable(),
  price: z.coerce.number().int().min(500, "Price must be at least ₹500"),
  condition: z.nativeEnum(ProductCondition),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(3000),
  specifications: z.string().trim().max(3000).optional().nullable(),
  portalPin: z.string().trim().optional(),
  images: z
    .array(z.string().trim().min(1))
    .min(1, "At least 1 image is required")
    .max(10, "Maximum 10 images allowed"),
});
