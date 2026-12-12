import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminApi, requireAnyPortalApi } from "@/backend/lib/auth";
import { stripImageMetadata } from "@/backend/lib/image-metadata";
import {
  isCloudStorageConfigured,
  uploadToCloudStorage,
} from "@/backend/lib/integrations";

const MAX_BYTES = 4 * 1024 * 1024;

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

function detectVideoType(
  buf: Buffer
): { ext: "mp4" | "webm" | "mov"; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (brand === "qt  ") {
      return { ext: "mov", mime: "video/quicktime" };
    }
    return { ext: "mp4", mime: "video/mp4" };
  }
  if (
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return { ext: "webm", mime: "video/webm" };
  }
  return null;
}

export async function POST(req: Request) {
  const auth = await requireAnyPortalApi({ requireActiveSubscription: true });
  if (auth.error) return auth.error;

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
      { error: "Image must be between 1 byte and 4MB" },
      { status: 400 }
    );
  }

  const rawScope = String(formData.get("scope") || "catalog").trim().toLowerCase();
  const opaqueFolder =
    rawScope === "kyc" || rawScope === "evidence" ? rawScope : "catalog";

  if (opaqueFolder === "kyc") {
    const adminAuth = await requireAdminApi();
    if (adminAuth.error) return adminAuth.error;
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const detectedImage = detectImageType(rawBuffer);
  const detectedVideo = detectedImage ? null : detectVideoType(rawBuffer);
  const detected = detectedImage || detectedVideo;
  if (!detected) {
    return NextResponse.json(
      {
        error:
          "Only valid JPG, PNG, WebP images or MP4, WebM, MOV videos are allowed",
      },
      { status: 400 }
    );
  }

  const sha256 = crypto.createHash("sha256").update(rawBuffer).digest("hex");
  const buffer =
    detectedImage && opaqueFolder === "catalog"
      ? stripImageMetadata(rawBuffer, detectedImage.ext)
      : rawBuffer;
  const filename = `${crypto.randomUUID()}.${detected.ext}`;

  if (isCloudStorageConfigured()) {
    try {
      const uploaded = await uploadToCloudStorage({
        buffer,
        objectPath: `${opaqueFolder}/${filename}`,
        contentType: detected.mime,
      });
      return NextResponse.json({
        url: uploaded.url,
        sha256,
        capturedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Cloud upload error:", err);
      return NextResponse.json(
        { error: "Image upload failed" },
        { status: 500 }
      );
    }
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Cloud storage is not configured in production" },
      { status: 503 }
    );
  }

  const dir = path.join(process.cwd(), "public", "uploads", opaqueFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), buffer);

  return NextResponse.json({
    url: `/api/upload/${opaqueFolder}/${filename}`,
    sha256,
    capturedAt: new Date().toISOString(),
  });
}
