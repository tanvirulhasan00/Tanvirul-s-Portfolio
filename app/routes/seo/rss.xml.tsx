import type { LoaderFunctionArgs } from "react-router";
import { getPublishedBlogPosts } from "~/lib/server/public-data";
import { buildCanonicalUrl, resolveSiteUrl } from "~/lib/seo";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function loader({ request }: LoaderFunctionArgs) {
  const siteUrl = resolveSiteUrl(request);
  const { posts, siteSettings, profile } = await getPublishedBlogPosts();

  const feedUrl = buildCanonicalUrl(siteUrl, "/rss.xml");
  const blogUrl = buildCanonicalUrl(siteUrl, "/blog");
  const channelTitle = `${siteSettings.siteName || profile.name} — Software QA & Engineering Blog`;
  const channelDesc =
    siteSettings.metaDescription ||
    "Articles and field notes on software quality assurance, manual & automated testing, API verification, and web development.";

  const itemsXml = posts
    .map((post) => {
      const link = buildCanonicalUrl(siteUrl, `/blog/${post.slug}`);
      const pubDate = new Date(post.publishedAt || post.createdAt).toUTCString();
      const authorName = post.authorName?.trim() || profile.name;
      const categories = (post.tags || [])
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");

      return (
        `    <item>\n` +
        `      <title>${escapeXml(post.title)}</title>\n` +
        `      <link>${escapeXml(link)}</link>\n` +
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>\n` +
        `      <pubDate>${escapeXml(pubDate)}</pubDate>\n` +
        `      <description>${escapeXml(post.seoDescription || post.excerpt)}</description>\n` +
        `      <dc:creator>${escapeXml(authorName)}</dc:creator>\n` +
        (categories ? `${categories}\n` : "") +
        `    </item>`
      );
    })
    .join("\n");

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n` +
    `  <channel>\n` +
    `    <title>${escapeXml(channelTitle)}</title>\n` +
    `    <link>${escapeXml(blogUrl)}</link>\n` +
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />\n` +
    `    <description>${escapeXml(channelDesc)}</description>\n` +
    `    <language>en-us</language>\n` +
    `    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>\n` +
    `${itemsXml ? `${itemsXml}\n` : ""}` +
    `  </channel>\n` +
    `</rss>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
