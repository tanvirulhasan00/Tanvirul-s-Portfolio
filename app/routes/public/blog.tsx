import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLoaderData,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { ArrowUpRight, Clock, Search } from "lucide-react";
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
          <div className="inline-flex items-center gap-2.5 pt-1">
            <span className="h-px w-6 bg-pass" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-pass font-medium">
              Editorial & Notes
            </span>
          </div>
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
                        ? "bg-pass text-pass-foreground"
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
                className="inline-flex min-h-10 items-center rounded-md border border-border bg-panel px-4 py-2 text-xs font-medium text-ink hover:bg-muted"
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
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((post) => {
              const authorLabel = post.authorName?.trim() || profile.name;
              return (
                <article
                  key={post.id}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-border/80 bg-panel shadow-[0_1px_2px_rgba(20,32,43,0.04)] transition-all duration-200 hover:border-pass/45 hover:shadow-[0_10px_28px_-14px_rgba(20,32,43,0.14)]"
                >
                  {post.coverImageUrl ? (
                    <Link
                      to={`/blog/${post.slug}`}
                      prefetch="intent"
                      className="block overflow-hidden border-b border-border/70 bg-paper aspect-[16/10]"
                    >
                      <SmartImage
                        src={post.coverImageUrl}
                        alt={post.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </Link>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="h-[2px] w-full bg-gradient-to-r from-pass/75 via-pass/25 to-transparent"
                    />
                  )}

                  <div className="flex flex-1 flex-col justify-between gap-5 p-6 sm:p-7">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {post.tags[0] ? (
                          <span className="rounded-full bg-pass/8 px-2.5 py-0.5 font-mono text-[11px] font-medium text-pass">
                            {post.tags[0]}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-pass">Field Note</span>
                        )}
                        <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                          <time dateTime={new Date(post.publishedAt).toISOString()}>
                            {new Date(post.publishedAt).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </time>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {post.readTime} min read
                          </span>
                        </div>
                      </div>

                      <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink leading-snug">
                        <Link
                          to={`/blog/${post.slug}`}
                          prefetch="intent"
                          className="hover:text-pass transition-colors"
                        >
                          {post.title}
                        </Link>
                      </h2>

                      <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed line-clamp-3">
                        {post.excerpt}
                      </p>

                      {post.tags.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.slice(1).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-paper border border-border/70 px-2.5 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-border/70 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-ink/70 truncate">
                        By {authorLabel}
                      </span>
                      <Link
                        to={`/blog/${post.slug}`}
                        prefetch="intent"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-pass hover:text-ink transition-colors shrink-0"
                      >
                        <span>Read article</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
