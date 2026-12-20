import type { LoaderFunctionArgs } from "react-router";
import {
  getPublicLayoutData,
  getPublishedBlogPosts,
  getPublishedProjects,
} from "~/lib/server/public-data";
import { buildCanonicalUrl, resolveSiteUrl } from "~/lib/seo";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(ts?: number): string {
  if (!ts || Number.isNaN(ts)) return new Date().toISOString();
  return new Date(ts).toISOString();
}

interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const siteUrl = resolveSiteUrl(request);

  const [layout, projectsData, blogData] = await Promise.all([
    getPublicLayoutData(),
    getPublishedProjects(),
    getPublishedBlogPosts(),
  ]);

  const latestProjectMod = projectsData.projects.reduce(
    (max, p) => Math.max(max, p.updatedAt || p.createdAt || 0),
    0
  );
  const latestBlogMod = blogData.posts.reduce(
    (max, p) => Math.max(max, p.updatedAt || p.publishedAt || p.createdAt || 0),
    0
  );
  const latestOverall = Math.max(
    layout.profile.updatedAt || 0,
    layout.siteSettings.updatedAt || 0,
    latestProjectMod,
    latestBlogMod
  );

  const entries: SitemapEntry[] = [
    {
      loc: buildCanonicalUrl(siteUrl, "/"),
      lastmod: toIsoDate(latestOverall),
      changefreq: "weekly",
      priority: "1.0",
    },
    {
      loc: buildCanonicalUrl(siteUrl, "/work"),
      lastmod: toIsoDate(latestProjectMod || latestOverall),
      changefreq: "weekly",
      priority: "0.9",
    },
    {
      loc: buildCanonicalUrl(siteUrl, "/blog"),
      lastmod: toIsoDate(latestBlogMod || latestOverall),
      changefreq: "weekly",
      priority: "0.9",
    },
  ];

  for (const project of projectsData.projects) {
    entries.push({
      loc: buildCanonicalUrl(siteUrl, `/work/${project.slug}`),
      lastmod: toIsoDate(project.updatedAt || project.createdAt),
      changefreq: "monthly",
      priority: project.featured ? "0.85" : "0.8",
    });
  }

  for (const post of blogData.posts) {
    entries.push({
      loc: buildCanonicalUrl(siteUrl, `/blog/${post.slug}`),
      lastmod: toIsoDate(post.updatedAt || post.publishedAt || post.createdAt),
      changefreq: "monthly",
      priority: "0.8",
    });
  }

  const urlsXml = entries
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${escapeXml(entry.loc)}</loc>\n` +
        `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n` +
        `    <changefreq>${entry.changefreq}</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`
    )
    .join("\n");

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urlsXml}\n` +
    `</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
