import {
  data,
  Link,
  useLoaderData,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft } from "lucide-react";
import { getPublishedBlogPostBySlug } from "~/lib/server/public-data";
import { cachedRouteLoader } from "~/lib/client-route-cache";
import { Breadcrumb } from "~/components/ui/breadcrumb";
import {
  BlogAuthorByline,
  BlogAuthorSection,
  resolvePostAuthor,
} from "~/components/public/BlogAuthorSection";
import { JsonLd } from "~/components/seo/JsonLd";
import { SmartImage } from "~/components/ui/smart-image";
import { buildBlogPostJsonLd, buildSeoMeta, resolveSiteUrl } from "~/lib/seo";
import type { BlogPost, Profile, SiteSettings, Social } from "~/types";

export async function loader({ params, request }: LoaderFunctionArgs) {
  if (!params.slug) {
    throw data("Not Found", { status: 404 });
  }
  const result = await getPublishedBlogPostBySlug(params.slug);
  if (!result.post) {
    throw data("Article not found", { status: 404 });
  }
  return {
    ...(result as {
      post: BlogPost;
      siteSettings: SiteSettings;
      profile: Profile;
      socials: Social[];
    }),
    siteUrl: resolveSiteUrl(request),
  };
}

export async function clientLoader({ params, serverLoader }: ClientLoaderFunctionArgs) {
  return cachedRouteLoader(`route:blog:${params.slug || ""}`, () =>
    serverLoader<typeof loader>()
  );
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  const post = loaderData?.post;
  const siteName = loaderData?.siteSettings?.siteName || "Tanvirul Hasan";
  const title = post?.seoTitle || (post ? `${post.title} — ${siteName}` : `Article — ${siteName}`);
  const description =
    post?.seoDescription ||
    post?.excerpt ||
    "Software QA Engineer article about testing, automation, and web development.";

  const authorName =
    loaderData?.post?.authorName?.trim() || loaderData?.profile?.name || "Tanvirul Hasan";

  return buildSeoMeta({
    title,
    description,
    pathname: post ? `/blog/${post.slug}` : "/blog",
    siteUrl: loaderData?.siteUrl,
    siteName,
    author: authorName,
    type: "article",
    image: post?.coverImageUrl || loaderData?.siteSettings?.ogImageUrl,
    imageAlt: post?.title || title,
    publishedTime: post?.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
    modifiedTime: post
      ? new Date(post.updatedAt || post.publishedAt).toISOString()
      : undefined,
    tags: post?.tags || [],
    keywords: [
      post?.title,
      post?.tags,
      authorName,
      "Software Quality Assurance",
      "QA Engineering Article",
    ],
  });
};

export default function BlogDetailPage() {
  const { post, siteSettings, profile, socials, siteUrl } = useLoaderData<{
    post: BlogPost;
    siteSettings: SiteSettings;
    profile: Profile;
    socials: Social[];
    siteUrl?: string;
  }>();

  const author = resolvePostAuthor(post, profile, socials);

  return (
    <div className="bg-paper text-ink py-12 sm:py-16 px-4 sm:px-6">
      <JsonLd
        data={buildBlogPostJsonLd({
          siteUrl: siteUrl || "",
          siteSettings,
          post,
          author,
        })}
      />
      <article className="max-w-3xl mx-auto space-y-8">
        <header className="space-y-5 border-b border-border pb-8">
          <Breadcrumb
            items={[
              { label: "Home", to: "/" },
              { label: "Writing", to: "/blog" },
              { label: post.title },
            ]}
          />

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink leading-tight">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {post.excerpt}
            </p>
          )}

          <BlogAuthorByline
            author={author}
            publishedAt={post.publishedAt}
            readTime={post.readTime}
          />

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-border bg-panel px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {post.coverImageUrl && (
          <figure className="overflow-hidden rounded-lg border border-border bg-panel">
            <SmartImage
              src={post.coverImageUrl}
              alt={post.title}
              fetchPriority="high"
              decoding="async"
              className="w-full h-auto max-h-[520px] object-cover"
            />
          </figure>
        )}

        <div className="rounded-lg border border-border bg-panel p-6 sm:p-10">
          <div className="prose-report">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                img: ({ src, alt, ...props }) => (
                  <SmartImage src={src || ""} alt={alt || ""} loading="lazy" {...props} />
                ),
              }}
            >
              {post.content}
            </ReactMarkdown>
          </div>
        </div>

        <BlogAuthorSection author={author} variant="full" />

        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-pass hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to all articles
          </Link>
          <Link
            to="/#contact"
            className="text-sm font-medium text-ink hover:text-pass transition-colors"
          >
            Discuss this article
          </Link>
        </div>
      </article>
    </div>
  );
}
