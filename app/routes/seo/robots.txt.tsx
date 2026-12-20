import type { LoaderFunctionArgs } from "react-router";
import { buildCanonicalUrl, resolveSiteUrl } from "~/lib/seo";

export async function loader({ request }: LoaderFunctionArgs) {
  const siteUrl = resolveSiteUrl(request);
  const sitemapUrl = buildCanonicalUrl(siteUrl, "/sitemap.xml");

  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /admin/",
    "Disallow: /api/",
    "",
    `Sitemap: ${sitemapUrl}`,
    "",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
    },
  });
}
