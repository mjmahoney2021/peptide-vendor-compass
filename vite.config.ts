// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { resolve } from "node:path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  nitro: {
    experimental: { tasks: true },
    tasks: {
      "crawl:daily": {
        handler: resolve("tasks/crawl/daily.ts"),
        description: "Scan shop prices, file certificates, and send held alerts.",
      },
    },
    scheduledTasks: { "*/5 * * * *": ["crawl:daily"] },
    cloudflare: {
      wrangler: {
        name: "comparapeptidos",
        workers_dev: false,
        compatibility_date: "2026-12-15",
        routes: [
          { pattern: "comparapeptidos.com", custom_domain: true },
          { pattern: "www.comparapeptidos.com", custom_domain: true },
        ],
        vars: {
          ALERT_SITE_URL: "https://comparapeptidos.com",
          SITE_URL: "https://comparapeptidos.com",
        },
      },
    },
  },
});
