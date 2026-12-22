import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLoaderData,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { Search } from "lucide-react";
import { getPublishedBlogPosts } from "~/lib/server/public-data";
import { cachedRouteLoader, seedRouteCache } from "~/lib/client-route-cache";
import { Breadcrumb } from "~/components/ui/breadcrumb";
import { BlogAuthorSection, resolvePostAuthor } from "~/components/public/BlogAuthorSection";
import { JsonLd } from "~/components/seo/JsonLd";
import { SmartImage } from "~/components/ui/smart-image";
import { buildBlogIndexJsonLd, buildSeoMeta, resolveSiteUrl } from "~/lib/seo";
import type { BlogPost, Profile, SiteSettings, Social } from "~/types";

export async function loader({ request }: LoaderFunctionArgs) {
  const result = await getPublishedBlogPosts();
  return {
    ...result,
    siteUrl: resolveSiteUrl(request),
  };
}

export async function clientLoader({ serverLoader }: ClientLoaderFunctionArgs) {
  return cachedRouteLoader("route:blog", () => serverLoader<typeof loader>());
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  const siteName = loaderData?.siteSettings?.siteName || "Tanvirul Hasan";
  const allPostTags = (loaderData?.posts || []).flatMap((p) => p.tags);
  return buildSeoMeta({
    title: `Software QA & Engineering Blog — ${siteName}`,
    description:
      "Technical articles and field notes by Tanvirul Hasan on software quality assurance, manual & automated testing, Selenium, API testing, and web engineering.",
    pathname: "/blog",
    siteUrl: loaderData?.siteUrl,
    siteName,
    author: loaderData?.profile?.name || "Tanvirul Hasan",
    image: loaderData?.siteSettings?.ogImageUrl || loaderData?.profile?.avatarUrl,
    keywords: [
      "Software Quality Assurance Blog",
      "QA Engineering Articles",
      "Software Testing Guides",
      "Test Automation Tutorials",
      "API Testing Best Practices",
      allPostTags,
    ],
  });
};

export default function BlogPage() {
  const loaderData = useLoaderData<{
    posts: BlogPost[];
    siteSettings: SiteSettings;
    profile: Profile;
    socials: Social[];
    siteUrl?: string;
  }>();
  const { posts, siteSettings, profile, socials, siteUrl } = loaderData;
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("all");

  useEffect(() => {
    seedRouteCache("route:blog", loaderData);
    for (const post of posts) {
      seedRouteCache(`route:blog:${post.slug}`, {
        post,
        siteSettings,
        profile,
        socials,
        siteUrl,
      });
    }
  }, [loaderData, posts, siteSettings, profile, socials, siteUrl]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      const matchesTag = selectedTag === "all" || p.tags.includes(selectedTag);
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  }, [posts, query, selectedTag]);

  return (
    <div className="bg-paper text-ink py-14 sm:py-20 px-4 sm:px-6">
      <JsonLd
        data={buildBlogIndexJsonLd({
          siteUrl: siteUrl || "",
          siteSettings,
          profile,
          posts,
        })}
      />
      <div className="max-w-5xl mx-auto space-y-10">
        <header className="space-y-3 border-b border-border pb-8">
          <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Writing" }]} />
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-ink">
            Writing & field notes
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-[64ch]">
            Notes on software quality assurance, test design, automation patterns, and full-stack engineering.
          </p>
        </header>

        <BlogAuthorSection
          author={resolvePostAuthor({}, profile, socials)}
          variant="compact"
        />

        {posts.length > 0 && (
          <search aria-label="Filter articles" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="relative max-w-md w-full">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <label htmlFor="blog-search" className="visually-hidden">
                  Search articles
                </label>
                <input
                  id="blog-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search articles by title or topic..."
                  className="w-full min-h-11 rounded-md border border-border bg-panel pl-9 pr-3.5 py-2 text-sm text-ink placeholder:text-muted-foreground/70"
                />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                {filtered.length} {filtered.length === 1 ? "article" : "articles"}
              </p>
            </div>

            {allTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
                <button
                  type="button"
                  onClick={() => setSelectedTag("all")}
                  aria-pressed={selectedTag === "all"}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedTag === "all"
                      ? "bg-ink text-paper"
                      : "border border-border bg-panel text-muted-foreground hover:text-ink"
                  }`}
                >
                  All topics
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    aria-pressed={selectedTag === tag}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedTag === tag
                        ? "bg-pass text-white"
                        : "border border-border bg-panel text-muted-foreground hover:text-ink"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </search>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-panel p-12 space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">
              {posts.length === 0 ? "No articles published yet" : "No matching articles"}
            </h2>
            <p className="text-sm text-muted-foreground max-w-[55ch]">
              {posts.length === 0
                ? "Field notes on testing strategy, regression workflows, and QA engineering will be published here."
                : "Try clearing the search query or choosing a different topic tag."}
            </p>
            {posts.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedTag("all");
                }}
                className="inline-flex min-h-10 items-center rounded-md border border-border bg-white px-4 py-2 text-xs font-medium text-ink hover:bg-muted"
              >
                Reset filters
              </button>
            ) : (
              <Link
                to="/work"
                className="inline-flex min-h-10 items-center rounded-md bg-ink px-4 py-2 text-xs font-semibold text-paper hover:bg-ink/90"
              >
                Explore case files instead
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border bg-panel">
            {filtered.map((post) => (
              <article key={post.id} className="p-6 sm:p-8">
                <div className="flex flex-col md:flex-row gap-6">
                  {post.coverImageUrl && (
                    <Link
                      to={`/blog/${post.slug}`}
                      className="md:w-64 shrink-0 overflow-hidden rounded-md border border-border bg-paper"
                    >
                      <SmartImage
                        src={post.coverImageUrl}
                        alt={post.title}
                        loading="lazy"
                        className="w-full h-44 md:h-full object-cover"
                      />
                    </Link>
                  )}
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
                      <time dateTime={new Date(post.publishedAt).toISOString()}>
                        {new Date(post.publishedAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </time>
                      <span>{post.readTime} min read</span>
                      {post.authorName?.trim() && (
                        <span>By {post.authorName.trim()}</span>
                      )}
                    </div>

                    <h2 className="font-display text-2xl font-bold text-ink leading-snug">
                      <Link
                        to={`/blog/${post.slug}`}
                        prefetch="intent"
                        className="hover:text-pass transition-colors"
                      >
                        {post.title}
                      </Link>
                    </h2>

                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-[66ch]">
                      {post.excerpt}
                    </p>

                    {post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {post.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-border/80 bg-paper px-2 py-0.5 text-xs text-muted-foreground"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
