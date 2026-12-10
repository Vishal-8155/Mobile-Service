import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

export function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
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

export async function createSignedStorageReadUrl(
  objectPath: string,
  expiresInSeconds = 60
): Promise<string> {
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
  objectPath: string
): Promise<{ signedUrl: string; token: string; path: string }> {
  const supabase = getSupabaseAdmin();
  const bucket = getStorageBucket();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(objectPath);
  if (error || !data?.signedUrl) {
    throw new Error(`Failed to create signed upload URL: ${error?.message || "unknown"}`);
  }
  return { signedUrl: data.signedUrl, token: data.token, path: data.path };
}
