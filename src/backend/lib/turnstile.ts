export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, error: "Bot verification is not configured" };
    }
    return { ok: true, skipped: true };
  }

  if (!token?.trim()) {
    return { ok: false, error: "Bot verification is required" };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token.trim());
    if (remoteIp && remoteIp !== "unknown") {
      form.set("remoteip", remoteIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );
    const data = (await res.json()) as { success?: boolean };
    if (!res.ok || !data.success) {
      return { ok: false, error: "Bot verification failed. Please retry." };
    }
    return { ok: true };
  } catch (err) {
    console.error("Turnstile verification error:", err);
    return { ok: false, error: "Unable to verify bot challenge" };
  }
}
