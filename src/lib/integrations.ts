import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

export function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function uploadToSupabaseStorage(params: {
  buffer: Buffer;
  objectPath: string;
  contentType: string;
}): Promise<{ url: string; bucket: string }> {
  const supabaseUrl = getSupabaseUrl()!.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "trade-uploads";

  const supabase = createSupabaseAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let { error } = await supabase.storage
    .from(bucket)
    .upload(params.objectPath, params.buffer, {
      contentType: params.contentType,
      upsert: true,
    });

  if (error && error.message.toLowerCase().includes("bucket")) {
    await supabase.storage.createBucket(bucket, { public: true });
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

  const { data } = supabase.storage.from(bucket).getPublicUrl(params.objectPath);

  return {
    bucket,
    url: data.publicUrl,
  };
}
