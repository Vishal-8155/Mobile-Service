import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedS3Client: S3Client | null = null;

function getAwsRegion(): string {
  return process.env.AWS_REGION || "ap-southeast-2";
}

export function getS3Bucket(): string | undefined {
  const b = process.env.AWS_S3_BUCKET?.trim();
  return b || undefined;
}

export function getCloudFrontMediaUrl(): string | undefined {
  const url = process.env.CLOUDFRONT_MEDIA_URL?.trim();
  return url ? url.replace(/\/+$/, "") : undefined;
}

export function isS3StorageConfigured(): boolean {
  return Boolean(getS3Bucket());
}

function getS3Client(): S3Client {
  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: getAwsRegion(),
      maxAttempts: 3,
    });
  }
  return cachedS3Client;
}

export function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isCloudStorageConfigured(): boolean {
  return isS3StorageConfigured() || isSupabaseStorageConfigured();
}

export function getStorageBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET || "trade-uploads";
}

function getSupabaseAdmin() {
  const supabaseUrl = getSupabaseUrl()!.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createSupabaseAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function resolveReadUrl(objectPath: string): string {
  const cfUrl = getCloudFrontMediaUrl();
  // Public catalog images can load straight from CloudFront edge cache;
  // private kyc/evidence objects always stay gated behind /api/upload/[...path].
  if (cfUrl && objectPath.startsWith("catalog/")) {
    return `${cfUrl}/${objectPath}`;
  }
  return `/api/upload/${objectPath}`;
}

export async function uploadToSupabaseStorage(params: {
  buffer: Buffer;
  objectPath: string;
  contentType: string;
}): Promise<{ url: string; bucket: string; objectPath: string }> {
  const bucket = getStorageBucket();
  const supabase = getSupabaseAdmin();

  let { error } = await supabase.storage
    .from(bucket)
    .upload(params.objectPath, params.buffer, {
      contentType: params.contentType,
      upsert: true,
    });

  if (error && error.message.toLowerCase().includes("bucket")) {
    await supabase.storage.createBucket(bucket, { public: false });
    const retry = await supabase.storage
      .from(bucket)
      .upload(params.objectPath, params.buffer, {
        contentType: params.contentType,
        upsert: true,
      });
    error = retry.error;
  }

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  return {
    bucket,
    objectPath: params.objectPath,
    url: `/api/upload/${params.objectPath}`,
  };
}

export async function uploadToCloudStorage(params: {
  buffer: Buffer;
  objectPath: string;
  contentType: string;
}): Promise<{ url: string; bucket: string; objectPath: string }> {
  const s3Bucket = getS3Bucket();
  if (s3Bucket) {
    const s3 = getS3Client();
    await s3.send(
      new PutObjectCommand({
        Bucket: s3Bucket,
        Key: params.objectPath,
        Body: params.buffer,
        ContentType: params.contentType,
        ServerSideEncryption: "AES256",
        CacheControl: params.objectPath.startsWith("catalog/")
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
      })
    );
    return {
      bucket: s3Bucket,
      objectPath: params.objectPath,
      url: resolveReadUrl(params.objectPath),
    };
  }

  return uploadToSupabaseStorage(params);
}

export async function createSignedStorageReadUrl(
  objectPath: string,
  expiresInSeconds = 60
): Promise<string> {
  const s3Bucket = getS3Bucket();
  if (s3Bucket) {
    const cfUrl = getCloudFrontMediaUrl();
    if (cfUrl && objectPath.startsWith("catalog/")) {
      return `${cfUrl}/${objectPath}`;
    }
    const s3 = getS3Client();
    return getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: s3Bucket, Key: objectPath }),
      { expiresIn: expiresInSeconds }
    );
  }

  const supabase = getSupabaseAdmin();
  const bucket = getStorageBucket();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(`Failed to create signed read URL: ${error?.message || "unknown"}`);
  }
  return data.signedUrl;
}

export async function createSignedStorageUploadUrl(
  objectPath: string,
  contentType = "image/jpeg"
): Promise<{
  signedUrl: string;
  token?: string;
  path: string;
  readUrl: string;
  contentType: string;
  provider: "s3" | "supabase";
}> {
  const s3Bucket = getS3Bucket();
  if (s3Bucket) {
    const s3 = getS3Client();
    const signedUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: s3Bucket,
        Key: objectPath,
        ContentType: contentType,
        ServerSideEncryption: "AES256",
      }),
      { expiresIn: 120 }
    );
    return {
      signedUrl,
      path: objectPath,
      readUrl: resolveReadUrl(objectPath),
      contentType,
      provider: "s3",
    };
  }

  const supabase = getSupabaseAdmin();
  const bucket = getStorageBucket();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(objectPath);
  if (error || !data?.signedUrl) {
    throw new Error(`Failed to create signed upload URL: ${error?.message || "unknown"}`);
  }
  return {
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
    readUrl: `/api/upload/${objectPath}`,
    contentType,
    provider: "supabase",
  };
}
