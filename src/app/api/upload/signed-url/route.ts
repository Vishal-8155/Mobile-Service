import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  requireActiveUserApi,
  requireAdminApi,
  requireDeliveryApi,
} from "@/backend/lib/auth";
import {
  createSignedStorageUploadUrl,
  isCloudStorageConfigured,
} from "@/backend/lib/integrations";

const requestSchema = z.object({
  ext: z.enum(["jpg", "jpeg", "png", "webp", "mp4", "webm", "mov"]),
  scope: z.enum(["catalog", "kyc", "evidence"]).default("catalog"),
  contentType: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireActiveUserApi();
  if (auth.error) {
    const deliveryAuth = await requireDeliveryApi();
    if (deliveryAuth.error) {
      const adminAuth = await requireAdminApi();
      if (adminAuth.error) return auth.error;
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid upload request" },
      { status: 400 }
    );
  }

  if (parsed.data.scope === "kyc") {
    const adminAuth = await requireAdminApi();
    if (adminAuth.error) return adminAuth.error;
  }

  if (!isCloudStorageConfigured()) {
    return NextResponse.json(
      { error: "Direct cloud storage upload is not configured" },
      { status: 503 }
    );
  }

  const ext = parsed.data.ext;
  const contentTypeMap: Record<typeof ext, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
  };
  const contentType = contentTypeMap[ext];
  const objectPath = `${parsed.data.scope}/${crypto.randomUUID()}.${ext}`;
  const signed = await createSignedStorageUploadUrl(objectPath, contentType);

  return NextResponse.json(signed);
}
