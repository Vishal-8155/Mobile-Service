import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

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

  // Prevent path traversal
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\") || s.includes("/"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const targetPath = path.resolve(uploadsRoot, ...segments);
  if (!targetPath.startsWith(`${uploadsRoot}${path.sep}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ext = path.extname(targetPath).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }

  try {
    const fileBuf = await fs.readFile(targetPath);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
