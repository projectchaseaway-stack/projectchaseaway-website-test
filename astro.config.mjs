import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";
import { localCasesPlugin } from "./plugins/local-cases.mjs";

const env = { ...loadEnv(process.env.NODE_ENV || "development", process.cwd(), ""), ...process.env };
const isProductionHost = env.CHASEAWAY_HOSTINGER === "1" || env.VERCEL_ENV === "production" ||
  (env.CF_PAGES === "1" && env.CF_PAGES_BRANCH === (env.PRODUCTION_BRANCH || "main"));
const canonicalOrigin = env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + env.VERCEL_PROJECT_PRODUCTION_URL : undefined) || env.CF_PAGES_URL;
if (isProductionHost && !canonicalOrigin) throw new Error("Set SITE_URL to the approved canonical HTTPS origin.");
const site = new URL(canonicalOrigin || (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "http://localhost:4321")).origin;
if (env.VERCEL && env.PUBLIC_INQUIRY_MODE === "live") throw new Error("The inquiry handler requires Cloudflare Pages. Use mock mode on Vercel until a live endpoint has been configured.");
if (env.VERCEL_ENV === "production" && env.CHASEAWAY_DEMO === "true") throw new Error("Disable sample work for the production site.");
if (env.CHASEAWAY_HOSTINGER === "1" && (env.CHASEAWAY_DEMO === "true" || env.PUBLIC_INQUIRY_MODE === "live")) {
  throw new Error("For a Hostinger static release, disable sample work and keep the inquiry form closed until a live endpoint is configured.");
}
if (isProductionHost && !site.startsWith("https://")) throw new Error("Production SITE_URL requires HTTPS.");

export default defineConfig({
  site,
  output: "static",
  devToolbar: { enabled: false },
  integrations: [react(), sitemap()],
  vite: {
    cacheDir: process.env.CHASEAWAY_VITE_CACHE || "node_modules/.vite-chaseaway",
    plugins: [tailwindcss(), localCasesPlugin()],
    server: { fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local-cases/**"] } }
  },
  server: { host: "127.0.0.1", port: 4321 }
});
