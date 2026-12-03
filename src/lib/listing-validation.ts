import { ProductCondition } from "@prisma/client";
import { z } from "zod";

export const listingSchema = z.object({
  brandId: z.string().min(1, "Brand is required"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  modelName: z.string().trim().min(1, "Model name is required").max(100),
  ram: z.string().trim().min(1, "RAM is required").max(30),
  storage: z.string().trim().min(1, "Storage is required").max(30),
  price: z.coerce.number().int().min(100, "Price must be at least ₹100"),
  condition: z.nativeEnum(ProductCondition),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(3000),
  specifications: z.string().trim().max(3000).optional().nullable(),
  images: z
    .array(z.string().trim().min(1))
    .min(1, "At least 1 image is required")
    .max(10, "Maximum 10 images allowed"),
});
