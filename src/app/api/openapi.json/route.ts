import { NextResponse } from "next/server";
import { requireAdminApi } from "@/backend/lib/auth";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    const auth = await requireAdminApi();
    if (auth.error) return auth.error;
  }

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Vericell Platform API",
      version: "1.0.0",
      description:
        "B2B/B2C Smartphone Marketplace, COD Order & OTP Verification API",
    },
    paths: {
      "/api/health": {
        get: {
          summary: "Health & database connectivity check",
          responses: {
            "200": { description: "Healthy" },
            "503": { description: "Database unreachable" },
          },
        },
      },
      "/api/auth/login": {
        post: {
          summary: "Authenticate user, delivery partner, or admin",
          responses: {
            "200": { description: "Authenticated session cookie set" },
            "401": { description: "Invalid credentials" },
            "429": { description: "Rate limited" },
          },
        },
      },
      "/api/auth/me": {
        get: {
          summary: "Get current authenticated user",
          responses: {
            "200": { description: "Current user profile" },
            "401": { description: "Unauthenticated" },
          },
        },
      },
      "/api/orders": {
        get: {
          summary: "List buyer and seller orders for current user",
          responses: { "200": { description: "Order list" } },
        },
        post: {
          summary: "Create a COD order (supports Idempotency-Key header)",
          parameters: [
            {
              name: "Idempotency-Key",
              in: "header",
              required: false,
              schema: { type: "string", minLength: 8, maxLength: 128 },
            },
          ],
          responses: {
            "200": { description: "Idempotent replay of existing order" },
            "201": { description: "Order created" },
            "409": { description: "Device no longer available" },
          },
        },
      },
      "/api/orders/{id}/otp": {
        get: {
          summary: "Reveal pickup or handover OTP for authorized party",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
            {
              name: "type",
              in: "query",
              required: true,
              schema: { type: "string", enum: ["PICKUP", "HANDOVER"] },
            },
          ],
          responses: {
            "200": { description: "OTP returned" },
            "403": { description: "Forbidden" },
          },
        },
      },
      "/api/seller/listings": {
        get: { summary: "List seller's device listings" },
        post: { summary: "Create a new smartphone listing" },
      },
      "/api/upload": {
        post: {
          summary:
            "Upload JPG/PNG/WebP image (strips EXIF metadata, stores in Supabase Storage)",
        },
      },
      "/api/specs": {
        get: { summary: "Search smartphone specifications catalog" },
      },
      "/api/cron/subscriptions": {
        post: {
          summary: "Expire overdue active subscriptions (Bearer CRON_SECRET)",
          responses: {
            "200": { description: "Expired count returned" },
            "401": { description: "Unauthorized" },
          },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
