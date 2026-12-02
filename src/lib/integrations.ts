import crypto from "node:crypto";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  );
}

export async function createRazorpayOrder(params: {
  amountInPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured on the server.");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountInPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay order creation failed: ${errText}`);
  }
  return res.json();
}

export function verifyRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.razorpaySignature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}

export async function sendWhatsAppMessage(params: {
  toPhone: string;
  message: string;
}): Promise<{ sent: boolean; reason?: string; messageId?: string }> {
  if (!isWhatsAppConfigured()) {
    return {
      sent: false,
      reason:
        "WhatsApp Business Cloud API credentials are not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.",
    };
  }

  const cleanPhone = params.toPhone.replace(/[^\d]/g, "");
  const normalizedPhone =
    cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const url = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: normalizedPhone,
      type: "text",
      text: { body: params.message },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return { sent: false, reason: `WhatsApp API error: ${text}` };
  }

  const json = await res.json();
  return { sent: true, messageId: json?.messages?.[0]?.id };
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const clean = phone.replace(/[^\d]/g, "");
  const normalized = clean.length === 10 ? `91${clean}` : clean;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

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

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

export function getIntegrationStatuses() {
  return {
    supabaseStorage: {
      configured: isSupabaseStorageConfigured(),
      label: "Supabase Storage (Images)",
      requiredEnv: [
        "SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "SUPABASE_STORAGE_BUCKET",
      ],
    },
    razorpay: {
      configured: isRazorpayConfigured(),
      label: "Razorpay Payment Gateway",
      requiredEnv: [
        "RAZORPAY_KEY_ID",
        "RAZORPAY_KEY_SECRET",
        "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      ],
    },
    whatsapp: {
      configured: isWhatsAppConfigured(),
      label: "WhatsApp Business Cloud API",
      requiredEnv: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"],
    },
    cloudinary: {
      configured: isCloudinaryConfigured(),
      label: "Cloudinary Media Storage",
      requiredEnv: [
        "CLOUDINARY_CLOUD_NAME",
        "CLOUDINARY_API_KEY",
        "CLOUDINARY_API_SECRET",
      ],
    },
    email: {
      configured: isEmailConfigured(),
      label: "SMTP Email Notifications",
      requiredEnv: ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"],
    },
  };
}
