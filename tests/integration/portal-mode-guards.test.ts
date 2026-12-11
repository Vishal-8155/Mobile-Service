import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../../src/proxy";
import {
  requireActiveUserApi,
  requireAdminApi,
  requireAdminPage,
  requireDealerUnlockedApi,
  requireDeliveryApi,
  requireDeliveryPage,
  requireOwnerApi,
  requirePageUser,
  requireUserApi,
} from "../../src/backend/lib/auth";

function withPortalMode<T>(mode: string | undefined, fn: () => Promise<T> | T): Promise<T> | T {
  const previous = process.env.PORTAL_MODE;
  if (mode === undefined) {
    delete process.env.PORTAL_MODE;
  } else {
    process.env.PORTAL_MODE = mode;
  }
  const restore = () => {
    if (previous === undefined) {
      delete process.env.PORTAL_MODE;
    } else {
      process.env.PORTAL_MODE = previous;
    }
  };
  try {
    const out = fn();
    if (out instanceof Promise) {
      return out.finally(restore);
    }
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test("auth.ts secondary API guards return 404 when their portal is disabled (CVE-2025-29927 defense)", async () => {
  await withPortalMode("marketplace", async () => {
    const adminRes = await requireAdminApi();
    assert.equal(adminRes.error?.status, 404);

    const ownerRes = await requireOwnerApi();
    assert.equal(ownerRes.error?.status, 404);

    const deliveryRes = await requireDeliveryApi();
    assert.equal(deliveryRes.error?.status, 404);
  });

  await withPortalMode("admin", async () => {
    const userRes = await requireUserApi();
    assert.equal(userRes.error?.status, 404);

    const activeRes = await requireActiveUserApi();
    assert.equal(activeRes.error?.status, 404);

    const unlockedRes = await requireDealerUnlockedApi();
    assert.equal(unlockedRes.error?.status, 404);

    const deliveryRes = await requireDeliveryApi();
    assert.equal(deliveryRes.error?.status, 404);
  });

  await withPortalMode("delivery", async () => {
    const adminRes = await requireAdminApi();
    assert.equal(adminRes.error?.status, 404);

    const userRes = await requireUserApi();
    assert.equal(userRes.error?.status, 404);
  });
});

test("auth.ts secondary Page guards invoke Next notFound() when portal is disabled", async () => {
  await withPortalMode("marketplace", async () => {
    await assert.rejects(() => requireAdminPage(), {
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    await assert.rejects(() => requireDeliveryPage(), {
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });

  await withPortalMode("admin", async () => {
    await assert.rejects(() => requirePageUser(), {
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });
});

test("proxy.ts enforces PORTAL_MODE 404s, redirects / per mode, and skips HTML /login redirects on /api/*", () => {
  withPortalMode("marketplace", () => {
    const adminLogin = proxy(new NextRequest("http://localhost:3000/admin/login"));
    assert.equal(adminLogin.status, 404);

    const adminApi = proxy(new NextRequest("http://localhost:3000/api/admin/users"));
    assert.equal(adminApi.status, 404);

    const deliveryPage = proxy(new NextRequest("http://localhost:3000/delivery"));
    assert.equal(deliveryPage.status, 404);

    // /api/* must NOT get redirected to /login when unauthenticated (must reach route for 401 JSON)
    const anonOrdersApi = proxy(new NextRequest("http://localhost:3000/api/orders"));
    assert.equal(anonOrdersApi.status, 200);
    assert.equal(anonOrdersApi.headers.get("location"), null);

    // HTML unauthenticated marketplace page still redirects to /login
    const anonHome = proxy(new NextRequest("http://localhost:3000/"));
    assert.equal(anonHome.status, 307);
    assert.match(anonHome.headers.get("location") || "", /\/login$/);
  });

  withPortalMode("admin", () => {
    const rootAnon = proxy(new NextRequest("http://localhost:3000/"));
    assert.equal(rootAnon.status, 307);
    assert.match(rootAnon.headers.get("location") || "", /\/admin\/login$/);

    const mobiles = proxy(new NextRequest("http://localhost:3000/mobiles"));
    assert.equal(mobiles.status, 404);

    const ordersApi = proxy(new NextRequest("http://localhost:3000/api/orders"));
    assert.equal(ordersApi.status, 404);

    const adminLogin = proxy(new NextRequest("http://localhost:3000/admin/login"));
    assert.equal(adminLogin.status, 200);
  });

  withPortalMode("delivery", () => {
    const rootAnon = proxy(new NextRequest("http://localhost:3000/"));
    assert.equal(rootAnon.status, 307);
    assert.match(rootAnon.headers.get("location") || "", /\/delivery\/login$/);

    const adminPage = proxy(new NextRequest("http://localhost:3000/admin"));
    assert.equal(adminPage.status, 404);

    const adminApi = proxy(new NextRequest("http://localhost:3000/api/admin/users"));
    assert.equal(adminApi.status, 404);

    const notifApi = proxy(new NextRequest("http://localhost:3000/api/notifications"));
    assert.equal(notifApi.status, 200);
    assert.equal(notifApi.headers.get("location"), null);
  });
});
