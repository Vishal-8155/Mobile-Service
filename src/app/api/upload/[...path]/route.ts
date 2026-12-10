import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  requireAdminApi,
  requireDeliveryApi,
  requireUserApi,
} from "@/backend/lib/auth";
import {
  createSignedStorageReadUrl,
  isSupabaseStorageConfigured,
} from "@/backend/lib/integrations";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const segments = (await context.params).path;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (
    segments.some(
      (s) => !s || s === "." || s === ".." || s.includes("\\") || s.includes("/")
    )
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const folder = segments[0];
  if (folder === "kyc") {
    const adminAuth = await requireAdminApi();
    if (adminAuth.error) return adminAuth.error;
  } else {
    const userAuth = await requireUserApi();
    if (userAuth.error) {
      const deliveryAuth = await requireDeliveryApi();
      if (deliveryAuth.error) {
        const adminAuth = await requireAdminApi();
        if (adminAuth.error) return userAuth.error;
      }
    }
  }

  const ext = path.extname(segments[segments.length - 1]).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }

  if (isSupabaseStorageConfigured()) {
    try {
      const signedUrl = await createSignedStorageReadUrl(segments.join("/"), 60);
      return NextResponse.redirect(signedUrl, {
        status: 302,
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const targetPath = path.resolve(uploadsRoot, ...segments);
  if (!targetPath.startsWith(`${uploadsRoot}${path.sep}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const fileBuf = await fs.readFile(targetPath);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control":
          folder === "kyc" || folder === "evidence"
            ? "private, no-store"
            : "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
