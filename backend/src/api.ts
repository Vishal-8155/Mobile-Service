import crypto from "node:crypto";
import path from "node:path";
import { createServer } from "node:http";
import { z } from "zod";
import { prisma } from "../../src/backend/lib/prisma";
import {
  createSignedStorageReadUrl,
  createSignedStorageUploadUrl,
  isCloudStorageConfigured,
} from "../../src/backend/lib/integrations";
import {
  authenticatePortalRequest,
  isDealerUnlockedFromCookies,
  parseCookies,
} from "./lambda-auth";

export interface LambdaUrlEvent {
  rawPath?: string;
  rawQueryString?: string;
  headers?: Record<string, string | undefined>;
  cookies?: string[];
  requestContext?: {
    http?: {
      method?: string;
      path?: string;
    };
  };
  body?: string | null;
  isBase64Encoded?: boolean;
}

export interface LambdaUrlResult {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

const signedUploadSchema = z.object({
  ext: z.enum(["jpg", "jpeg", "png", "webp"]),
  scope: z.enum(["catalog", "kyc", "evidence"]).default("catalog"),
});

function json(
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {}
): LambdaUrlResult {
  return {
    statusCode,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  };
}

function getCorsHeaders(origin?: string): Record<string, string> {
  if (!origin) return {};
  const rawAllowed = [
    process.env.NEXT_PUBLIC_APP_URLS,
    process.env.NEXT_PUBLIC_APP_URL,
  ]
    .filter(Boolean)
    .join(",");
  const allowedOrigins = new Set(
    rawAllowed
      .split(",")
      .map((item) => item.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  );
  if (allowedOrigins.has(origin.replace(/\/+$/, ""))) {
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      vary: "Origin",
    };
  }
  return {};
}

export async function routeBackendRequest(params: {
  method: string;
  pathname: string;
  search: string;
  cookieHeader: string;
  origin?: string;
  bodyText: string;
}): Promise<LambdaUrlResult> {
  const cors = getCorsHeaders(params.origin);
  if (params.method === "OPTIONS") {
    return { statusCode: 204, headers: cors, body: "" };
  }

  const cookies = parseCookies(params.cookieHeader);

  if (params.method === "GET" && params.pathname === "/api/health") {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return json(
        200,
        {
          ok: true,
          db: "ok",
          runtime: "aws-lambda",
          region: process.env.AWS_REGION || "ap-southeast-2",
          timestamp: new Date().toISOString(),
        },
        { ...cors, "cache-control": "no-store" }
      );
    } catch (err) {
      console.error("Health check failed:", err);
      return json(503, { ok: false, db: "error" }, { ...cors, "cache-control": "no-store" });
    }
  }

  if (params.method === "GET" && params.pathname === "/api/catalog/search") {
    const user = await authenticatePortalRequest(cookies, "user");
    if (!user || !user.subscriptionActive) {
      return json(401, { error: "Unauthorized" }, cors);
    }
    const qs = new URLSearchParams(params.search);
    const q = qs.get("q")?.trim() || "";
    if (q.length < 2) {
      return json(200, { items: [] }, cors);
    }

    const dealerUnlocked = await isDealerUnlockedFromCookies(cookies, user);
    const products = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        sellerId: { not: user.id },
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { modelName: { contains: q, mode: "insensitive" } },
          { ram: { contains: q, mode: "insensitive" } },
          { storage: { contains: q, mode: "insensitive" } },
          { networkType: { contains: q, mode: "insensitive" } },
          { brand: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        slug: true,
        title: true,
        modelName: true,
        ram: true,
        storage: true,
        networkType: true,
        price: true,
        brand: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    });

    return json(
      200,
      {
        items: products.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          modelName: p.modelName,
          ram: p.ram,
          storage: p.storage,
          networkType: p.networkType,
          price: dealerUnlocked ? p.price : null,
          brandName: p.brand.name,
          imageUrl: p.images[0]?.url || null,
        })),
      },
      { ...cors, "cache-control": "private, max-age=30" }
    );
  }

  if (params.method === "POST" && params.pathname === "/api/upload/signed-url") {
    const activeUser = await authenticatePortalRequest(cookies, "user");
    const deliveryUser = !activeUser
      ? await authenticatePortalRequest(cookies, "delivery")
      : null;
    const adminUser = !activeUser && !deliveryUser
      ? await authenticatePortalRequest(cookies, "admin")
      : null;

    if ((!activeUser || !activeUser.subscriptionActive) && !deliveryUser && !adminUser) {
      return json(401, { error: "Unauthorized" }, cors);
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(params.bodyText || "{}");
    } catch {
      return json(400, { error: "Invalid JSON body" }, cors);
    }

    const parsed = signedUploadSchema.safeParse(parsedBody);
    if (!parsed.success) {
      return json(
        400,
        { error: parsed.error.issues[0]?.message || "Invalid upload request" },
        cors
      );
    }

    if (parsed.data.scope === "kyc") {
      const admin = adminUser || (await authenticatePortalRequest(cookies, "admin"));
      if (!admin) {
        return json(403, { error: "Admin authentication required for KYC uploads" }, cors);
      }
    }

    if (!isCloudStorageConfigured()) {
      return json(503, { error: "Cloud storage is not configured" }, cors);
    }

    const ext = parsed.data.ext;
    const contentType =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    const objectPath = `${parsed.data.scope}/${crypto.randomUUID()}.${ext}`;
    const signed = await createSignedStorageUploadUrl(objectPath, contentType);
    return json(200, signed, cors);
  }

  if (params.method === "GET" && params.pathname.startsWith("/api/upload/")) {
    const rest = params.pathname.slice("/api/upload/".length);
    const segments = rest.split("/").filter(Boolean);
    if (
      segments.length === 0 ||
      segments.some((s) => s === "." || s === ".." || s.includes("\\"))
    ) {
      return json(403, { error: "Forbidden" }, cors);
    }

    const folder = segments[0];
    if (folder === "kyc") {
      const admin = await authenticatePortalRequest(cookies, "admin");
      if (!admin) return json(403, { error: "Forbidden" }, cors);
    } else {
      const authed =
        (await authenticatePortalRequest(cookies, "user")) ||
        (await authenticatePortalRequest(cookies, "delivery")) ||
        (await authenticatePortalRequest(cookies, "admin"));
      if (!authed) return json(401, { error: "Unauthorized" }, cors);
    }

    const ext = path.extname(segments[segments.length - 1]).toLowerCase();
    if (![".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
      return json(400, { error: "Unsupported file type" }, cors);
    }

    if (!isCloudStorageConfigured()) {
      return json(404, { error: "Not found" }, cors);
    }

    try {
      const signedUrl = await createSignedStorageReadUrl(segments.join("/"), 60);
      return {
        statusCode: 302,
        headers: {
          ...cors,
          location: signedUrl,
          "cache-control": "private, no-store",
        },
        body: "",
      };
    } catch {
      return json(404, { error: "Not found" }, cors);
    }
  }

  return json(404, { error: "Route not found on AWS backend" }, cors);
}

/**
 * AWS Lambda Function URL / API Gateway HTTP API (v2) entrypoint.
 */
export async function handler(event: LambdaUrlEvent): Promise<LambdaUrlResult> {
  const method = (event.requestContext?.http?.method || "GET").toUpperCase();
  const pathname = event.rawPath || event.requestContext?.http?.path || "/";
  const search = event.rawQueryString || "";
  const headers = event.headers || {};
  const cookieHeader =
    event.cookies && event.cookies.length > 0
      ? event.cookies.join("; ")
      : headers.cookie || headers.Cookie || "";
  const origin = headers.origin || headers.Origin;
  const bodyText = event.body
    ? event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body
    : "";

  return routeBackendRequest({
    method,
    pathname,
    search,
    cookieHeader,
    origin,
    bodyText,
  });
}

// Standalone HTTP server mode (compatible with AWS Lambda Web Functions / local node runner)
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("api.ts") || process.argv[1].endsWith("api.js"))
) {
  const port = Number(process.env.PORT || 4000);
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(Buffer.from(c));
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    const out = await routeBackendRequest({
      method: (req.method || "GET").toUpperCase(),
      pathname: url.pathname,
      search: url.search.slice(1),
      cookieHeader: req.headers.cookie || "",
      origin: req.headers.origin,
      bodyText: Buffer.concat(chunks).toString("utf8"),
    });
    res.writeHead(out.statusCode, out.headers);
    res.end(out.body);
  });
  server.listen(port, () => {
    console.log(`TRADe AWS backend listening on port ${port}`);
  });
}
