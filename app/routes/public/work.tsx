import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLoaderData,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import {
  ArrowUpRight,
  ExternalLink,
  FileCheck2,
  FolderGit2,
  Search,
} from "lucide-react";
import { getPublishedProjects } from "~/lib/server/public-data";
import { cachedRouteLoader, seedRouteCache } from "~/lib/client-route-cache";
import { Breadcrumb } from "~/components/ui/breadcrumb";
import { JsonLd } from "~/components/seo/JsonLd";
import { SmartImage } from "~/components/ui/smart-image";
import { buildSeoMeta, buildWorkIndexJsonLd, resolveSiteUrl } from "~/lib/seo";
import type { Project, SiteSettings } from "~/types";

export async function loader({ request }: LoaderFunctionArgs) {
  const result = await getPublishedProjects();
  return {
    ...result,
    siteUrl: resolveSiteUrl(request),
  };
}

export async function clientLoader({ serverLoader }: ClientLoaderFunctionArgs) {
  return cachedRouteLoader("route:work", () => serverLoader<typeof loader>());
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  const siteName = loaderData?.siteSettings?.siteName || "Tanvirul Hasan";
  const projectTech = (loaderData?.projects || []).flatMap(
    (p) => p.technologies,
  );
  return buildSeoMeta({
    title: `QA Case Files & Projects — ${siteName}`,
    description:
      "Inspect documented QA case files, manual & automated test suites, Selenium & Postman API verification reports, and web engineering projects by Tanvirul Hasan.",
    pathname: "/work",
    siteUrl: loaderData?.siteUrl,
    siteName,
    image: loaderData?.siteSettings?.ogImageUrl,
    keywords: [
      "QA Case Files",
      "Software Testing Projects",
      "Test Case Documentation",
      "QA Portfolio Projects",
      "Test Automation Case Studies",
      projectTech,
    ],
  });
};

export default function WorkPage() {
  const loaderData = useLoaderData<{
    projects: Project[];
    siteSettings: SiteSettings;
    siteUrl?: string;
  }>();
  const { projects, siteSettings, siteUrl } = loaderData;
  const [query, setQuery] = useState("");
  const [selectedTech, setSelectedTech] = useState<string>("all");

  useEffect(() => {
    seedRouteCache("route:work", loaderData);
    for (const project of projects) {
      seedRouteCache(`route:work:${project.slug}`, {
        project,
        siteSettings,
        siteUrl,
      });
    }
  }, [loaderData, projects, siteSettings, siteUrl]);

  const allTechnologies = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => p.technologies.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesTech =
        selectedTech === "all" || p.technologies.includes(selectedTech);
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q));
      return matchesTech && matchesQuery;
    });
  }, [projects, query, selectedTech]);

  return (
    <div className="bg-paper text-ink py-14 sm:py-20 px-4 sm:px-6">
      <JsonLd
        data={buildWorkIndexJsonLd({
          siteUrl: siteUrl || "",
          siteSettings,
          projects,
        })}
      />
      <div className="max-w-6xl mx-auto space-y-10">
        <header className="space-y-3 border-b border-border pb-8">
          <Breadcrumb
            items={[{ label: "Home", to: "/" }, { label: "Case files" }]}
          />
          <div className="inline-flex items-center gap-2.5 pt-1">
            <span className="h-px w-6 bg-pass" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-pass font-medium">
              Selected Work
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-ink">
            Case files
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-[64ch]">
            Verification suites, manual and automated test documentation, and
            engineering work. Open any entry to inspect the full case file.
          </p>
        </header>

        {projects.length > 0 && (
          <search aria-label="Filter case files" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="relative max-w-md w-full">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <label htmlFor="work-search" className="visually-hidden">
                  Filter projects by keyword or tool
                </label>
                <input
                  id="work-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by project, test type, or tool..."
                  className="w-full min-h-11 rounded-md border border-border bg-panel pl-9 pr-3.5 py-2 text-sm text-ink placeholder:text-muted-foreground/70"
                />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Showing {filtered.length} of {projects.length}
              </p>
            </div>

            {allTechnologies.length > 0 && (
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Filter by technology"
              >
                <button
                  type="button"
                  onClick={() => setSelectedTech("all")}
                  aria-pressed={selectedTech === "all"}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedTech === "all"
                      ? "bg-ink text-paper"
                      : "border border-border bg-panel text-muted-foreground hover:text-ink"
                  }`}
                >
                  All
                </button>
                {allTechnologies.map((tech) => (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => setSelectedTech(tech)}
                    aria-pressed={selectedTech === tech}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedTech === tech
                        ? "bg-pass text-white"
                        : "border border-border bg-panel text-muted-foreground hover:text-ink"
                    }`}
                  >
                    {tech}
                  </button>
                ))}
              </div>
            )}
          </search>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-panel p-12 text-left space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">
              {projects.length === 0
                ? "No case files published yet"
                : "No matching case files"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {projects.length === 0
                ? "Published case files will appear here once added."
                : "Try clearing the search query or selecting a different technology filter."}
            </p>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedTech("all");
                }}
                className="inline-flex min-h-10 items-center rounded-md border border-border bg-white px-4 py-2 text-xs font-medium text-ink hover:bg-muted"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((project, idx) => (
              <article
                key={project.id}
                className="group relative overflow-hidden rounded-xl border border-border/80 bg-panel shadow-[0_1px_2px_rgba(20,32,43,0.04)] transition-all duration-200 hover:border-pass/45 hover:shadow-[0_10px_26px_-12px_rgba(20,32,43,0.14)]"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[3.5px] bg-gradient-to-b from-pass/80 via-pass/35 to-transparent"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 px-6 py-5 sm:px-7 sm:py-6">
                  <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
                    {project.coverImageUrl ? (
                      <Link
                        to={`/work/${project.slug}`}
                        prefetch="intent"
                        className="block h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-paper"
                      >
                        <SmartImage
                          src={project.coverImageUrl}
                          alt={project.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </Link>
                    ) : (
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pass/8 text-pass ring-1 ring-pass/15">
                        <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-pass shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-ink truncate">
                          <Link
                            to={`/work/${project.slug}`}
                            prefetch="intent"
                            className="hover:text-pass transition-colors"
                          >
                            {project.title}
                          </Link>
                        </h2>
                        {project.featured && (
                          <span className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-pass/10 px-2.5 py-0.5 text-[11px] font-medium text-pass">
                            Featured
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed line-clamp-2">
                        {project.shortDescription}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-16 sm:pl-0">
                    {project.technologies.length > 0 && (
                      <div className="hidden md:flex items-center gap-1.5">
                        {project.technologies.slice(0, 3).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full bg-paper border border-border/70 px-3 py-1 text-xs font-medium text-ink/75 max-w-[130px] truncate"
                          >
                            {tech}
                          </span>
                        ))}
                        {project.technologies.length > 3 && (
                          <span className="rounded-full bg-paper border border-border/70 px-2 py-1 font-mono text-xs text-muted-foreground">
                            +{project.technologies.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open live artifact"
                          aria-label={`Open live artifact for ${project.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-paper/60 text-muted-foreground hover:border-pass/40 hover:text-pass transition-colors"
                        >
                          <ExternalLink
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                      {project.repoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="View repository"
                          aria-label={`View repository for ${project.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-paper/60 text-muted-foreground hover:border-pass/40 hover:text-pass transition-colors"
                        >
                          <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}
                      <Link
                        to={`/work/${project.slug}`}
                        prefetch="intent"
                        className="inline-flex items-center gap-1 pl-1.5 text-sm font-semibold text-pass hover:text-ink transition-colors"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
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
