import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const allow = import.meta.env.PUBLIC_ALLOW_INDEXING === "true" && site?.protocol === "https:";
  const body = allow ? `User-agent: *\nAllow: /\nSitemap: ${new URL("/sitemap-index.xml", site)}\n` : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
