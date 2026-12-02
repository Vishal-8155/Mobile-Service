import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth";
import {
  isCloudinaryConfigured,
  isSupabaseStorageConfigured,
  uploadToSupabaseStorage,
} from "@/lib/integrations";
import { hasValidImageMagicBytes } from "@/lib/security";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAdminUser();
  if (errorResponse || !user) return errorResponse!;

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, and WebP images are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5MB or smaller." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (!hasValidImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "Invalid image file contents. File signature does not match image type." },
        { status: 400 }
      );
    }

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

    // Priority 1: Supabase Storage (recommended for Vercel)
    if (isSupabaseStorageConfigured()) {
      const uploaded = await uploadToSupabaseStorage({
        buffer,
        objectPath: `products/${filename}`,
        contentType: file.type,
      });
      return NextResponse.json({
        url: uploaded.url,
        provider: "supabase",
        bucket: uploaded.bucket,
      });
    }

    // Priority 2: Cloudinary
    if (isCloudinaryConfigured()) {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
      const apiKey = process.env.CLOUDINARY_API_KEY!;
      const apiSecret = process.env.CLOUDINARY_API_SECRET!;
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = "trade/products";
      const signature = crypto
        .createHash("sha1")
        .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const uploadForm = new FormData();
      uploadForm.append("file", new Blob([buffer], { type: file.type }), file.name);
      uploadForm.append("api_key", apiKey);
      uploadForm.append("timestamp", String(timestamp));
      uploadForm.append("folder", folder);
      uploadForm.append("signature", signature);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: "POST", body: uploadForm }
      );
      if (!res.ok) {
        throw new Error("Cloudinary upload failed");
      }
      const data = await res.json();
      return NextResponse.json({ url: data.secure_url, provider: "cloudinary" });
    }

    // Priority 3: Local filesystem fallback (dev only; Vercel filesystem is read-only)
    if (process.env.VERCEL === "1") {
      return NextResponse.json(
        {
          error:
            "Cloud image storage is required on Vercel. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your Vercel Environment Variables.",
        },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      url: `/uploads/${filename}`,
      provider: "local",
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Failed to upload image." }, { status: 500 });
  }
}
