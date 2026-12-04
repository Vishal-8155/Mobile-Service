import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "vericell-keepalive",
		compatibilityDate: "2026-11-27",
		entrypoint,
		triggers: [triggers.scheduled({ schedule: "0 */12 * * *" })],
		env: {
			APP_BASE_URL: bindings.text("https://your-app.vercel.app"),
			CRON_SECRET: bindings.text(""),
		},
	},
});
