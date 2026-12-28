import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { langPages } from "./scripts/lang-pages";

// GitHub Pages cannot send response headers, so the production page carries its security policy as meta tags.
// Only PostHog (analytics and session replay, see src/ui/track.ts) and Google Analytics (Google's tag, configured
// by public/ga.js, 28 Dec 2026) may be reached besides this site.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://us-assets.i.posthog.com https://www.googletagmanager.com",
  "connect-src 'self' https://us.i.posthog.com https://us-assets.i.posthog.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "img-src 'self' data: blob: https://*.google-analytics.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");
const secure = (): Plugin => ({
  name: "secure-meta", apply: "build",
  transformIndexHtml: html => html.replace("<head>", `<head>\n<meta http-equiv="Content-Security-Policy" content="${CSP}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`),
});
export default defineConfig({ base: "/", plugins: [react(), secure(), langPages()], build: { chunkSizeWarningLimit: 900 } });
