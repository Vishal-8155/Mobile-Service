import { env } from "cloudflare:workers";

function getBaseUrl(): string | null {
	const raw = env.APP_BASE_URL?.trim();
	if (!raw || raw.includes("your-app.vercel.app")) {
		return null;
	}
	return raw.replace(/\/$/, "");
}

async function pingHealth(baseUrl: string): Promise<Response> {
	return fetch(`${baseUrl}/api/health`, {
		headers: { "user-agent": "vericell-keepalive-worker/1.0" },
	});
}

async function runSubscriptionCron(baseUrl: string): Promise<void> {
	const secret = env.CRON_SECRET?.trim();
	if (!secret) {
		throw new Error("CRON_SECRET is missing in keepalive worker environment");
	}

	const res = await fetch(`${baseUrl}/api/cron/subscriptions`, {
		method: "POST",
		headers: {
			authorization: `Bearer ${secret}`,
			"user-agent": "vericell-keepalive-worker/1.0",
		},
	});
	if (!res.ok) {
		throw new Error(`Subscription cron failed with status ${res.status}`);
	}
}

export default {
	async fetch() {
		const baseUrl = getBaseUrl();
		if (!baseUrl) {
			return Response.json(
				{ ok: false, error: "Set APP_BASE_URL in cloudflare.config.ts" },
				{ status: 400 }
			);
		}
		const res = await pingHealth(baseUrl);
		return new Response(await res.text(), {
			status: res.status,
			headers: { "content-type": "application/json" },
		});
	},
	async scheduled() {
		const baseUrl = getBaseUrl();
		if (!baseUrl) return;

		const health = await pingHealth(baseUrl);
		if (!health.ok) {
			throw new Error(`Healthcheck failed with status ${health.status}`);
		}
		await runSubscriptionCron(baseUrl);
	},
} satisfies ExportedHandler;
