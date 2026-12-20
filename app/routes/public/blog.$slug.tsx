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
import type { BlogPost, Profile, SiteSettings, Social } from "~/types";

export async function loader({ params }: LoaderFunctionArgs) {
  if (!params.slug) {
    throw data("Not Found", { status: 404 });
  }
  const result = await getPublishedBlogPostBySlug(params.slug);
  if (!result.post) {
    throw data("Article not found", { status: 404 });
  }
  return result as {
    post: BlogPost;
    siteSettings: SiteSettings;
    profile: Profile;
    socials: Social[];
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
    "Software QA Engineer article about testing, automation, and development.";

  const authorName =
    loaderData?.post?.authorName?.trim() || loaderData?.profile?.name || "Tanvirul Hasan";

  const tags = [
    { title },
    { name: "description", content: description },
    { name: "author", content: authorName },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "article" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
  if (post?.coverImageUrl) {
    tags.push({ property: "og:image", content: post.coverImageUrl });
  }
  return tags;
};

export default function BlogDetailPage() {
  const { post, profile, socials } = useLoaderData<{
    post: BlogPost;
    siteSettings: SiteSettings;
    profile: Profile;
    socials: Social[];
  }>();

  const author = resolvePostAuthor(post, profile, socials);

  return (
    <div className="bg-paper text-ink py-12 sm:py-16 px-4 sm:px-6">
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
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="w-full h-auto max-h-[520px] object-cover"
            />
          </figure>
        )}

        <div className="rounded-lg border border-border bg-panel p-6 sm:p-10">
          <div className="prose-report">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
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
