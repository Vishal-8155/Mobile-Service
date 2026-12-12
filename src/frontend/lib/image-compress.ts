"use client";

export type UploadScope = "catalog" | "kyc" | "evidence";

const MAX_FALLBACK_UPLOAD_BYTES = 4 * 1024 * 1024;

async function decodeImageSource(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      close: () => bitmap.close(),
    };
  } catch {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });
      return {
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        close: () => URL.revokeObjectURL(objectUrl),
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }
}

/**
 * Compresses an uploaded image client-side using Canvas so all device & KYC
 * photos are automatically resized (max 1280px) and compressed before upload.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.78
): Promise<File> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }

  let source: Awaited<ReturnType<typeof decodeImageSource>> | null = null;
  try {
    source = await decodeImageSource(file);
    let { width, height } = source;

    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    source.draw(ctx, width, height);

    const targetMime =
      file.type === "image/png" ? "image/webp" : "image/jpeg";
    const ext = targetMime === "image/webp" ? "webp" : "jpg";

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, quality)
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.${ext}`, {
      type: targetMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    source?.close();
  }
}

function inferImageExt(file: File): "jpg" | "jpeg" | "png" | "webp" {
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

function inferVideoExt(file: File): "mp4" | "webm" | "mov" | null {
  const mime = file.type.toLowerCase();
  if (mime === "video/mp4") return "mp4";
  if (mime === "video/webm") return "webm";
  if (mime === "video/quicktime") return "mov";
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".mp4")) return "mp4";
  if (lower.endsWith(".webm")) return "webm";
  if (lower.endsWith(".mov")) return "mov";
  return null;
}

const MAX_CLOUD_VIDEO_BYTES = 25 * 1024 * 1024;

/**
 * Uploads an image (compressed) or video (MP4/WebM/MOV) via signed URL or multipart fallback.
 */
export async function uploadMediaFile(
  rawFile: File,
  scope: UploadScope = "catalog"
): Promise<{ url: string; kind: "image" | "video" }> {
  const videoExt = inferVideoExt(rawFile);
  if (!videoExt) {
    const res = await uploadImageFile(rawFile, scope);
    return { ...res, kind: "image" };
  }

  if (rawFile.size === 0 || rawFile.size > MAX_CLOUD_VIDEO_BYTES) {
    throw new Error("Video must be between 1 byte and 25MB");
  }

  const contentType =
    videoExt === "webm"
      ? "video/webm"
      : videoExt === "mov"
        ? "video/quicktime"
        : "video/mp4";

  try {
    const signRes = await fetch("/api/upload/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ext: videoExt, scope, contentType }),
    });
    if (signRes.ok) {
      const signed = (await signRes.json()) as {
        signedUrl?: string;
        readUrl?: string;
        contentType?: string;
      };
      if (signed.signedUrl && signed.readUrl) {
        const putRes = await fetch(signed.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": signed.contentType || contentType },
          body: rawFile,
        });
        if (putRes.ok) {
          return { url: signed.readUrl, kind: "video" };
        }
      }
    }
  } catch {
    // Fall back to multipart upload below
  }

  if (rawFile.size > MAX_FALLBACK_UPLOAD_BYTES) {
    throw new Error("Video exceeds 4MB fallback limit when direct cloud upload is unavailable");
  }

  const fd = new FormData();
  fd.append("scope", scope);
  fd.append("file", rawFile);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) {
    throw new Error(json.error || "Failed to upload video");
  }
  return { url: json.url, kind: "video" };
}

/**
 * Compresses the image, prefers direct-to-cloud presigned PUT (/api/upload/signed-url)
 * to bypass serverless payload limits, and falls back to multipart /api/upload in local dev.
 */
export async function uploadImageFile(
  rawFile: File,
  scope: UploadScope = "catalog"
): Promise<{ url: string }> {
  const file = await compressImageFile(rawFile);
  const ext = inferImageExt(file);
  const contentType =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

  try {
    const signRes = await fetch("/api/upload/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ext, scope, contentType }),
    });
    if (signRes.ok) {
      const signed = (await signRes.json()) as {
        signedUrl?: string;
        readUrl?: string;
        contentType?: string;
      };
      if (signed.signedUrl && signed.readUrl) {
        const putRes = await fetch(signed.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": signed.contentType || contentType },
          body: file,
        });
        if (putRes.ok) {
          return { url: signed.readUrl };
        }
      }
    }
  } catch {
    // Fall back to multipart upload below
  }

  if (file.size > MAX_FALLBACK_UPLOAD_BYTES) {
    throw new Error("Image exceeds 4MB limit after compression");
  }

  const fd = new FormData();
  fd.append("scope", scope);
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) {
    throw new Error(json.error || "Failed to upload image");
  }
  return { url: json.url };
}
