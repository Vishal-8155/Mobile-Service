const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = buckets.get(params.key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return {
      allowed: true,
      remaining: params.limit - 1,
      retryAfterSeconds: Math.ceil(params.windowMs / 1000),
    };
  }
  if (entry.count >= params.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return {
    allowed: true,
    remaining: params.limit - entry.count,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

/**
 * Shared serverless rate limiter using Upstash Redis REST when configured,
 * falling back to in-memory checkRateLimit for local development.
 */
export async function checkRateLimitAsync(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    return checkRateLimit(params);
  }

  const windowSec = Math.max(1, Math.ceil(params.windowMs / 1000));
  const redisKey = `rl:${params.key}`;
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSec, "NX"],
        ["TTL", redisKey],
      ]),
      cache: "no-store",
    });
    if (!res.ok) return checkRateLimit(params);
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const ttl = Math.max(1, Number(data?.[2]?.result ?? windowSec));
    if (count > params.limit) {
      return { allowed: false, remaining: 0, retryAfterSeconds: ttl };
    }
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - count),
      retryAfterSeconds: ttl,
    };
  } catch {
    return checkRateLimit(params);
  }
}
