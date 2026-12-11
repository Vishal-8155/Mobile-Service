import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { stripImageMetadata } from "../../src/backend/lib/image-metadata";

const s3 = new S3Client({
  region: process.env.AWS_REGION || "ap-southeast-2",
  maxAttempts: 3,
});

interface S3EventRecord {
  s3?: {
    bucket?: { name?: string };
    object?: { key?: string };
  };
}

function inferExt(key: string): "jpg" | "png" | "webp" | null {
  const lower = key.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".webp")) return "webp";
  return null;
}

/**
 * Strips EXIF/GPS camera metadata from newly uploaded catalog images in S3.
 * Uses `x-amz-meta-exif-stripped` to avoid infinite S3 ObjectCreated loops.
 */
export async function handler(event: { Records?: S3EventRecord[] }) {
  const results: Array<{ key: string; status: string }> = [];

  for (const record of event.Records || []) {
    const bucket = record.s3?.bucket?.name;
    const rawKey = record.s3?.object?.key;
    if (!bucket || !rawKey) continue;

    const key = decodeURIComponent(rawKey.replace(/\+/g, " "));
    if (!key.startsWith("catalog/")) {
      results.push({ key, status: "skipped_non_catalog" });
      continue;
    }

    const ext = inferExt(key);
    if (!ext) {
      results.push({ key, status: "skipped_ext" });
      continue;
    }

    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    if (head.Metadata?.["exif-stripped"] === "true") {
      results.push({ key, status: "already_stripped" });
      continue;
    }

    const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!obj.Body) {
      results.push({ key, status: "empty_body" });
      continue;
    }

    const rawBytes = await obj.Body.transformToByteArray();
    const rawBuf = Buffer.from(rawBytes);
    const cleaned = stripImageMetadata(rawBuf, ext);

    if (cleaned.length < rawBuf.length) {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: cleaned,
          ContentType: obj.ContentType || "image/jpeg",
          ServerSideEncryption: "AES256",
          CacheControl: "public, max-age=31536000, immutable",
          Metadata: { "exif-stripped": "true" },
        })
      );
      results.push({ key, status: "stripped_and_updated" });
    } else {
      results.push({ key, status: "clean_no_exif" });
    }
  }

  return { ok: true, processed: results };
}
