import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireActiveUserApi, requireDeliveryApi } from "@/backend/lib/auth";
import { stripImageMetadata } from "@/backend/lib/image-metadata";
import {
  isSupabaseStorageConfigured,
  uploadToSupabaseStorage,
} from "@/backend/lib/integrations";

const MAX_BYTES = 5 * 1024 * 1024;

function detectImageType(
  buf: Buffer
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function POST(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) {
    const deliveryAuth = await requireDeliveryApi();
    if (deliveryAuth.error) return auth.error;
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be between 1 byte and 5MB" },
      { status: 400 }
    );
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(rawBuffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Only valid JPG, PNG, or WebP images are allowed" },
      { status: 400 }
    );
  }

  const buffer = stripImageMetadata(rawBuffer, detected.ext);
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const opaqueFolder = "catalog";

  if (isSupabaseStorageConfigured()) {
    try {
      const uploaded = await uploadToSupabaseStorage({
        buffer,
        objectPath: `${opaqueFolder}/${filename}`,
        contentType: detected.mime,
      });
      return NextResponse.json({ url: uploaded.url });
    } catch (err) {
      console.error("Supabase upload error:", err);
      return NextResponse.json(
        { error: "Image upload failed" },
        { status: 500 }
      );
    }
  }

  const dir = path.join(process.cwd(), "public", "uploads", opaqueFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), buffer);

  return NextResponse.json({
    url: `/api/upload/${opaqueFolder}/${filename}`,
  });
}
