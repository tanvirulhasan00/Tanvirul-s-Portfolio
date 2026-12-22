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
import { ArrowLeft, ExternalLink, FolderGit2, FileCheck2 } from "lucide-react";
import { getPublishedProjectBySlug } from "~/lib/server/public-data";
import { cachedRouteLoader } from "~/lib/client-route-cache";
import { Breadcrumb } from "~/components/ui/breadcrumb";
import { JsonLd } from "~/components/seo/JsonLd";
import { SmartImage } from "~/components/ui/smart-image";
import { buildProjectDetailJsonLd, buildSeoMeta, resolveSiteUrl } from "~/lib/seo";
import type { Project, SiteSettings } from "~/types";

export async function loader({ params, request }: LoaderFunctionArgs) {
  if (!params.slug) {
    throw data("Not Found", { status: 404 });
  }
  const result = await getPublishedProjectBySlug(params.slug);
  if (!result.project) {
    throw data("Case file not found", { status: 404 });
  }
  return {
    ...(result as { project: Project; siteSettings: SiteSettings }),
    siteUrl: resolveSiteUrl(request),
  };
}

export async function clientLoader({ params, serverLoader }: ClientLoaderFunctionArgs) {
  return cachedRouteLoader(`route:work:${params.slug || ""}`, () =>
    serverLoader<typeof loader>()
  );
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  const project = loaderData?.project;
  const siteName = loaderData?.siteSettings?.siteName || "Tanvirul Hasan";
  const title = project ? `${project.title} — ${siteName}` : `Case File — ${siteName}`;
  const description =
    project?.shortDescription || "Project case file by Tanvirul Hasan, Software QA Engineer.";

  return buildSeoMeta({
    title,
    description,
    pathname: project ? `/work/${project.slug}` : "/work",
    siteUrl: loaderData?.siteUrl,
    siteName,
    type: "article",
    image: project?.coverImageUrl || loaderData?.siteSettings?.ogImageUrl,
    imageAlt: project ? `${project.title} — QA Case File` : title,
    publishedTime: project?.createdAt ? new Date(project.createdAt).toISOString() : undefined,
    modifiedTime: project?.updatedAt ? new Date(project.updatedAt).toISOString() : undefined,
    tags: project?.technologies || [],
    keywords: [
      project?.title,
      project?.technologies,
      "QA Case Study",
      "Software Testing Case File",
    ],
  });
};

export default function WorkDetailPage() {
  const { project, siteSettings, siteUrl } = useLoaderData<{
    project: Project;
    siteSettings: SiteSettings;
    siteUrl?: string;
  }>();

  return (
    <div className="bg-paper text-ink py-12 sm:py-16 px-4 sm:px-6">
      <JsonLd
        data={buildProjectDetailJsonLd({
          siteUrl: siteUrl || "",
          siteSettings,
          project,
        })}
      />
      <article className="max-w-4xl mx-auto space-y-10">
        <header className="space-y-5 border-b border-border pb-8">
          <Breadcrumb
            items={[
              { label: "Home", to: "/" },
              { label: "Case files", to: "/work" },
              { label: project.title },
            ]}
          />

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded bg-pass/10 px-2 py-0.5 text-pass font-medium">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              VERIFIED CASE FILE
            </span>
            <span>slug: /work/{project.slug}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink leading-tight">
            {project.title}
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[65ch]">
            {project.shortDescription}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap gap-1.5">
              {project.technologies.map((tech) => (
                <span
                  key={tech}
                  className="rounded border border-border bg-panel px-2.5 py-1 font-mono text-xs text-ink/85"
                >
                  {tech}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink/90 transition-colors"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Open live artifact
                </a>
              )}
              {project.repoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-muted transition-colors"
                >
                  <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                  View repository
                </a>
              )}
            </div>
          </div>
        </header>

        {project.coverImageUrl && (
          <figure className="overflow-hidden rounded-lg border border-border bg-panel">
            <SmartImage
              src={project.coverImageUrl}
              alt={`${project.title} cover preview`}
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
              {project.description}
            </ReactMarkdown>
          </div>
        </div>

        {project.images && project.images.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-ink">Evidence & screenshots</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {project.images.map((image, index) => (
                <figure
                  key={index}
                  className="overflow-hidden rounded-lg border border-border bg-panel"
                >
                  <SmartImage
                    src={image}
                    alt={`${project.title} screenshot ${index + 1}`}
                    loading="lazy"
                    className="w-full h-auto object-cover"
                  />
                </figure>
              ))}
            </div>
          </section>
        )}

        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/work"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-pass hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to all case files
          </Link>
          <Link
            to="/#contact"
            className="text-sm font-medium text-ink hover:text-pass transition-colors"
          >
            Ask about this project
          </Link>
        </div>
      </article>
    </div>
  );
}
