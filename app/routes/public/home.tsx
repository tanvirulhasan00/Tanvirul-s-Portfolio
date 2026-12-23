import { useEffect, useState } from "react";
import {
  data,
  Link,
  useLoaderData,
  type ActionFunctionArgs,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { cachedRouteLoader, seedRouteCache } from "~/lib/client-route-cache";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  MapPin,
  Mail,
  Phone,
  Star,
} from "lucide-react";
import {
  getHomePageData,
  saveContactMessageServer,
  type HomePageData,
} from "~/lib/server/public-data";
import { messageSchema } from "~/lib/schemas";
import { HeroTestRun, type SuiteCheck } from "~/components/public/HeroTestRun";
import {
  ContactForm,
  type ContactActionResult,
} from "~/components/public/ContactForm";
import { MobileSlider } from "~/components/public/MobileSlider";
import { SocialIcon } from "~/components/public/SocialIcon";
import { JsonLd } from "~/components/seo/JsonLd";
import { SmartImage } from "~/components/ui/smart-image";
import { buildHomeJsonLd, buildSeoMeta, resolveSiteUrl } from "~/lib/seo";
import type { Skill } from "~/types";

function pickRandomBlogPosts<T>(posts: readonly T[], count = 3): T[] {
  const copy = [...posts];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export async function loader({ request }: LoaderFunctionArgs) {
  const homeData = await getHomePageData();
  const sourcePosts = homeData.allBlogPosts ?? homeData.blogPosts;
  return {
    ...homeData,
    blogPosts: pickRandomBlogPosts(sourcePosts, 3),
    siteUrl: resolveSiteUrl(request),
  };
}

export async function clientLoader({ serverLoader }: ClientLoaderFunctionArgs) {
  const homeData = await cachedRouteLoader("route:home", () =>
    serverLoader<typeof loader>(),
  );
  const sourcePosts = homeData.allBlogPosts ?? homeData.blogPosts;
  return {
    ...homeData,
    blogPosts: pickRandomBlogPosts(sourcePosts, 3),
  };
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();

  // Honeypot trap — accept silently without saving spam
  const trap = String(formData.get("companyWebsite") || "").trim();
  if (trap.length > 0) {
    return data<ContactActionResult>({
      ok: true,
      message: "Thanks for reaching out. Your message has been logged.",
    });
  }

  const raw = {
    name: String(formData.get("name") || ""),
    email: String(formData.get("email") || ""),
    subject: String(formData.get("subject") || ""),
    body: String(formData.get("body") || ""),
  };

  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: NonNullable<ContactActionResult["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof typeof fieldErrors | undefined;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return data<ContactActionResult>(
      {
        ok: false,
        fieldErrors,
        message: "Please fix the highlighted fields and try again.",
      },
      { status: 400 },
    );
  }

  try {
    await saveContactMessageServer(parsed.data);
    return data<ContactActionResult>({
      ok: true,
      message: "Your message has been delivered to Tanvirul's inbox.",
    });
  } catch (error) {
    console.error("Failed to store contact message:", error);
    return data<ContactActionResult>(
      {
        ok: false,
        message:
          "Message delivery is temporarily unavailable. Please use the direct email link on the left.",
      },
      { status: 500 },
    );
  }
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  const profile = loaderData?.profile;
  const siteSettings = loaderData?.siteSettings;
  const title =
    siteSettings?.metaTitle ||
    `${profile?.name || "Tanvirul Hasan"} — ${
      profile?.title || "Software Quality Assurance (SQA) Engineer"
    }`;
  const description =
    siteSettings?.metaDescription ||
    profile?.summary ||
    "Tanvirul Hasan — Software Quality Assurance (SQA) Engineer specializing in manual & automated testing, Selenium, Postman API testing, and full-stack web engineering.";

  const dynamicSkillKeywords = (loaderData?.skillsByGroup || []).flatMap(
    (g) => [g.name, ...g.skills.map((s) => s.name)],
  );
  const dynamicProjectKeywords = (loaderData?.projects || []).flatMap(
    (p) => p.technologies,
  );

  return buildSeoMeta({
    title,
    description,
    pathname: "/",
    siteUrl: loaderData?.siteUrl,
    siteName: siteSettings?.siteName || profile?.name || "Tanvirul Hasan",
    author: profile?.name || "Tanvirul Hasan",
    type: "profile",
    image: siteSettings?.ogImageUrl || profile?.avatarUrl,
    imageAlt: `${profile?.name || "Tanvirul Hasan"} — ${
      profile?.title || "Software Quality Assurance Engineer"
    }`,
    keywords: [
      profile?.name,
      profile?.title,
      profile?.location,
      dynamicSkillKeywords,
      dynamicProjectKeywords,
    ],
  });
};

const LEVEL_SEGMENTS: Record<Skill["level"], number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  expert: 4,
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function formatPeriod(start: string, end?: string, current?: boolean): string {
  const formatPart = (val: string) => {
    const match = val.match(/^(\d{4})-(\d{2})/);
    if (!match) return val;
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const mIdx = Number(match[2]) - 1;
    return months[mIdx] ? `${months[mIdx]} ${match[1]}` : val;
  };
  const left = formatPart(start);
  const right = current ? "Present" : end ? formatPart(end) : "";
  return right ? `${left} — ${right}` : left;
}

export default function HomePage() {
  const homeData = useLoaderData<HomePageData & { siteUrl?: string }>();
  const {
    profile,
    siteSettings,
    skillsByGroup,
    experiences,
    educations,
    projects,
    allProjects,
    blogPosts,
    allBlogPosts,
    testimonials,
    socials,
    siteUrl,
  } = homeData;

  const [copiedEmail, setCopiedEmail] = useState(false);

  // Seed client route cache from initial SSR data so Overview -> Work -> Blog -> Overview is 0ms
  useEffect(() => {
    seedRouteCache("route:home", homeData);
    seedRouteCache("route:work", {
      projects: allProjects ?? projects,
      siteSettings,
      siteUrl,
    });
    seedRouteCache("route:blog", {
      posts: allBlogPosts ?? blogPosts,
      siteSettings,
      profile,
      socials,
      siteUrl,
    });
    for (const p of allProjects ?? projects) {
      seedRouteCache(`route:work:${p.slug}`, {
        project: p,
        siteSettings,
        siteUrl,
      });
    }
    for (const post of allBlogPosts ?? blogPosts) {
      seedRouteCache(`route:blog:${post.slug}`, {
        post,
        siteSettings,
        profile,
        socials,
        siteUrl,
      });
    }
  }, [
    homeData,
    allProjects,
    projects,
    allBlogPosts,
    blogPosts,
    siteSettings,
    profile,
    socials,
    siteUrl,
  ]);

  const totalSkills = skillsByGroup.reduce(
    (acc, g) => acc + g.skills.length,
    0,
  );
  const currentRole = experiences.find((e) => e.current) || experiences[0];
  const availability = profile.availability ?? "available";

  const suiteChecks: SuiteCheck[] = [
    {
      id: "summary",
      target: "#summary",
      label: "profile.identity",
      detail: `${profile.title} · ${profile.location}`,
      durationMs: 18,
    },
    {
      id: "skills",
      target: "#skills",
      label: "skills.coverage",
      detail: `${totalSkills} verified skills across ${skillsByGroup.length} areas`,
      durationMs: 32,
    },
    {
      id: "experience",
      target: "#experience",
      label: "experience.ledger",
      detail: currentRole
        ? `${currentRole.role} @ ${currentRole.company}`
        : `${experiences.length} recorded roles`,
      durationMs: 26,
    },
    {
      id: "projects",
      target: "#projects",
      label: "projects.case_files",
      detail: `${projects.length} documented case ${projects.length === 1 ? "file" : "files"}`,
      durationMs: 41,
    },
    {
      id: "contact",
      target: "#contact",
      label: "contact.channel",
      detail:
        availability === "available"
          ? "Open for QA & engineering roles"
          : "Direct inbox active",
      durationMs: 14,
    },
  ];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard API unavailable; mailto link remains directly clickable
    }
  };

  return (
    <div className="bg-paper text-ink">
      <JsonLd
        data={buildHomeJsonLd({
          siteUrl: siteUrl || "",
          profile,
          siteSettings,
          socials,
          skillsByGroup,
          experiences,
          educations,
          projects,
        })}
      />
      {/* 1. Hero — Split identity + orchestrated resolved test run */}
      <section id="summary" className="border-b border-border bg-panel">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 gap-7 sm:gap-9 lg:gap-10 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 lg:col-span-6 space-y-5 sm:space-y-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-[11px] sm:text-xs font-medium ${
                    availability === "available"
                      ? "border-pass/25 bg-pass/8 text-pass"
                      : "border-warn/30 bg-warn/10 text-warn"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      availability === "available" ? "bg-pass" : "bg-warn"
                    }`}
                    aria-hidden="true"
                  />
                  {availability === "available"
                    ? "Available for QA & engineering roles"
                    : "Currently engaged"}
                </span>
                {profile.location && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{profile.location}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center sm:items-start gap-3.5 sm:gap-4">
                {profile.avatarUrl && (
                  <SmartImage
                    src={profile.avatarUrl}
                    alt={`Portrait of ${profile.name}, ${profile.title}`}
                    width={80}
                    height={80}
                    fetchPriority="high"
                    decoding="async"
                    className="h-14 w-14 sm:h-20 sm:w-20 rounded-lg object-cover border border-border shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-ink leading-[1.1] break-words">
                    {profile.name}
                  </h1>
                  <p className="mt-1 sm:mt-2 font-display text-base sm:text-xl font-medium text-muted-foreground leading-snug">
                    {profile.title}
                  </p>
                </div>
              </div>

              <p className="text-sm sm:text-base leading-relaxed text-ink/85 max-w-[60ch]">
                {profile.summary}
              </p>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                <a
                  href="#contact"
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 transition-colors text-center"
                >
                  Get in touch
                </a>
                {profile.resumeUrl && (
                  <a
                    href={profile.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink hover:bg-muted transition-colors text-center"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Download résumé
                  </a>
                )}
                <Link
                  to="/work"
                  prefetch="intent"
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-paper/70 px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted transition-colors text-center"
                >
                  Browse case files
                </Link>
              </div>

              {socials.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-border/70">
                  {socials.map((social) => (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-ink transition-colors"
                    >
                      <SocialIcon icon={social.icon} className="h-4 w-4" />
                      <span>{social.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 w-full lg:col-span-6">
              <HeroTestRun
                checks={suiteChecks}
                subjectName={profile.name}
                availability={availability}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Skills — Coverage Matrix (tabular ledger, not pastel pill clouds) */}
      {skillsByGroup.length > 0 && (
        <section
          id="skills"
          className="py-16 sm:py-20 px-4 sm:px-6 border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  Coverage matrix
                </h2>
                <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-[60ch]">
                  Core QA disciplines, automation tooling, and full-stack
                  technologies used in day-to-day verification and delivery.
                </p>
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                {totalSkills} skills · {skillsByGroup.length} domains
              </p>
            </div>

            <div className="rounded-lg border border-border bg-panel divide-y divide-border overflow-hidden">
              {skillsByGroup.map((group) => (
                <div
                  key={group.id}
                  className="grid gap-4 p-5 sm:p-6 md:grid-cols-12 md:items-start"
                >
                  <div className="md:col-span-4">
                    <h3 className="font-display text-base font-semibold text-ink">
                      {group.name}
                    </h3>
                    {group.description && (
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        {group.description}
                      </p>
                    )}
                  </div>
                  <ul
                    className="md:col-span-8 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                    role="list"
                  >
                    {group.skills.map((skill) => {
                      const filled = LEVEL_SEGMENTS[skill.level] ?? 2;
                      return (
                        <li
                          key={skill.id}
                          className="flex items-center justify-between gap-3 rounded-md border border-border/80 bg-paper/45 px-3 py-2"
                        >
                          <span className="text-sm font-medium text-ink truncate">
                            {skill.name}
                          </span>
                          <span
                            className="flex items-center gap-0.5 shrink-0"
                            aria-label={`${skill.level} proficiency`}
                            title={`${skill.name}: ${skill.level}`}
                          >
                            {[1, 2, 3, 4].map((seg) => (
                              <span
                                key={seg}
                                className={`h-1.5 w-2.5 rounded-[1px] ${
                                  seg <= filled ? "bg-pass" : "bg-border"
                                }`}
                                aria-hidden="true"
                              />
                            ))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Experience — Signal-red timeline ledger (evolved from CV) */}
      {experiences.length > 0 && (
        <section
          id="experience"
          className="py-16 sm:py-20 px-4 sm:px-6 bg-panel border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <div className="mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Executed work
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-[60ch]">
                Production roles shipping and validating software with
                engineering teams.
              </p>
            </div>

            <ol
              className="relative border-l-2 border-signal pl-6 sm:pl-8 space-y-10"
              role="list"
            >
              {experiences.map((exp) => (
                <li key={exp.id} className="relative">
                  <span
                    className="absolute -left-[31px] sm:-left-[39px] top-1.5 h-3 w-3 rounded-full border-2 border-signal bg-panel"
                    aria-hidden="true"
                  />
                  <div className="grid gap-4 md:grid-cols-12">
                    <div className="md:col-span-4 space-y-1">
                      <p className="font-mono text-xs font-medium text-ink">
                        {formatPeriod(exp.startDate, exp.endDate, exp.current)}
                      </p>
                      <p className="text-sm font-semibold text-pass">
                        {exp.company}
                      </p>
                      {exp.location && (
                        <p className="text-xs text-muted-foreground">
                          {exp.location}
                        </p>
                      )}
                    </div>

                    <div className="md:col-span-8 space-y-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-xl font-semibold text-ink">
                          {exp.role}
                        </h3>
                        {exp.current && (
                          <span className="rounded bg-pass/10 px-2 py-0.5 font-mono text-[11px] font-medium text-pass">
                            ACTIVE
                          </span>
                        )}
                      </div>

                      {exp.description && (
                        <p className="text-sm sm:text-base text-ink/85 leading-relaxed max-w-[65ch]">
                          {exp.description}
                        </p>
                      )}

                      {exp.highlights && exp.highlights.length > 0 && (
                        <ul
                          className="space-y-2 text-sm text-ink/85"
                          role="list"
                        >
                          {exp.highlights.map((highlight, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span
                                className="mt-2 h-1.5 w-1.5 rounded-full bg-pass shrink-0"
                                aria-hidden="true"
                              />
                              <span>{highlight}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {exp.technologies && exp.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {exp.technologies.map((tech) => (
                            <span
                              key={tech}
                              className="rounded border border-border bg-paper px-2.5 py-0.5 font-mono text-xs text-ink/80"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* 4. Projects — Refined Editorial Case Files (mirrors Education section, max 8, newest first) */}
      {projects.length > 0 && (
        <section
          id="projects"
          className="py-14 sm:py-24 px-4 sm:px-6 border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-start">
              {/* Left sticky editorial header rail */}
              <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-24 space-y-4">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2.5">
                    <span className="h-px w-6 bg-pass" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-pass font-medium">
                      Selected Work
                    </span>
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
                    Case files
                  </h2>
                  <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed max-w-[34ch]">
                    Test documentation, verification suites, and engineering
                    work you can inspect directly.
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    to="/work"
                    prefetch="intent"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-panel px-4 py-2 text-xs font-semibold text-ink hover:border-pass/50 hover:text-pass transition-colors"
                  >
                    <span>View all case files</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  {allProjects && allProjects.length > projects.length && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Showing {projects.length} newest of {allProjects.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Right wide, low-height single-row cards on desktop; swipeable slider on mobile (newest at top, max 8) */}
              <div className="min-w-0 w-full lg:col-span-8">
                <MobileSlider
                  label="Case files"
                  desktopClassName="md:block md:space-y-4"
                >
                  {projects.slice(0, 8).map((project, idx) => (
                    <article
                      key={project.id}
                      className="group relative h-full md:h-auto w-full max-w-full overflow-hidden rounded-xl border border-border/80 bg-panel shadow-[0_1px_2px_rgba(20,32,43,0.04)] transition-all duration-200 hover:border-pass/45 hover:shadow-[0_10px_26px_-12px_rgba(20,32,43,0.14)]"
                    >
                      {/* Delicate left emerald hairline */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3.5px] bg-gradient-to-b from-pass/80 via-pass/35 to-transparent"
                      />

                      <div className="h-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 p-4 pl-5 sm:px-7 sm:py-6">
                      {/* Left: thumbnail/medallion + title + description */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5 min-w-0 flex-1">
                        {project.coverImageUrl ? (
                          <Link
                            to={`/work/${project.slug}`}
                            prefetch="intent"
                            className="block h-36 w-full sm:h-20 sm:w-32 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-paper"
                          >
                            <SmartImage
                              src={project.coverImageUrl}
                              alt={project.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </Link>
                        ) : (
                          <div className="flex items-center justify-between sm:block shrink-0">
                            <span className="inline-flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-pass/8 text-pass ring-1 ring-pass/15">
                              <FileCheck2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                            </span>
                            <div className="flex items-center gap-2 sm:hidden">
                              <span className="font-mono text-xs font-semibold text-pass">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              {project.featured && (
                                <span className="inline-flex items-center rounded-full bg-pass/10 px-2.5 py-0.5 text-[11px] font-medium text-pass">
                                  Featured
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono text-xs font-semibold text-pass shrink-0 ${
                                project.coverImageUrl ? "inline" : "hidden sm:inline"
                              }`}
                            >
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <h3 className="font-display text-base sm:text-xl font-semibold tracking-tight text-ink leading-snug line-clamp-2 sm:truncate">
                              <Link
                                to={`/work/${project.slug}`}
                                prefetch="intent"
                                className="hover:text-pass transition-colors"
                              >
                                {project.title}
                              </Link>
                            </h3>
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

                      {/* Right: compact tech tags + icon links + inspect */}
                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0 pt-3 border-t border-border/70 sm:pt-0 sm:border-t-0">
                        {project.technologies.length > 0 && (
                          <div className="flex sm:hidden md:flex items-center flex-wrap gap-1.5 min-w-0">
                            {project.technologies.slice(0, 2).map((tech) => (
                              <span
                                key={tech}
                                className="rounded-full bg-paper border border-border/70 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-medium text-ink/75 max-w-[115px] truncate"
                              >
                                {tech}
                              </span>
                            ))}
                            {project.technologies.length > 2 && (
                              <span className="rounded-full bg-paper border border-border/70 px-2 py-0.5 sm:py-1 font-mono text-[11px] sm:text-xs text-muted-foreground">
                                +{project.technologies.length - 2}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-2 ml-auto sm:ml-0 shrink-0">
                          {project.liveUrl && (
                            <a
                              href={project.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open live artifact"
                              aria-label={`Open live artifact for ${project.title}`}
                              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border/80 bg-paper/60 text-muted-foreground hover:border-pass/40 hover:text-pass transition-colors"
                            >
                              <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                            </a>
                          )}
                          {project.repoUrl && (
                            <a
                              href={project.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View repository"
                              aria-label={`View repository for ${project.title}`}
                              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border/80 bg-paper/60 text-muted-foreground hover:border-pass/40 hover:text-pass transition-colors"
                            >
                              <FolderGit2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                            </a>
                          )}
                          <Link
                            to={`/work/${project.slug}`}
                            prefetch="intent"
                            className="inline-flex items-center gap-1 pl-1 text-xs sm:text-sm font-semibold text-pass hover:text-ink transition-colors"
                          >
                            <span>Inspect</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
                </MobileSlider>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Blog — Refined Editorial Writing & Field Notes (slider on mobile, magazine grid on desktop) */}
      {blogPosts.length > 0 && (
        <section
          id="blog"
          className="py-14 sm:py-24 px-4 sm:px-6 bg-panel border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-12">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2.5">
                  <span className="h-px w-6 bg-pass" aria-hidden="true" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-pass font-medium">
                    Editorial & Notes
                  </span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
                  Writing & field notes
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground max-w-[56ch]">
                  Practical notes on test design, regression strategies, and
                  software quality.
                </p>
              </div>
              <Link
                to="/blog"
                prefetch="intent"
                className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-border bg-paper/60 px-4 py-2 text-xs font-semibold text-ink hover:border-pass/50 hover:text-pass transition-colors"
              >
                <span>All articles</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <MobileSlider
              label="Articles"
              desktopClassName={
                blogPosts.length === 1
                  ? "md:block max-w-3xl"
                  : blogPosts.length === 2
                    ? "md:grid md:gap-6 md:grid-cols-2"
                    : "md:grid md:gap-6 md:grid-cols-2 lg:grid-cols-3"
              }
            >
              {blogPosts.map((post) => {
                const authorLabel = post.authorName?.trim() || profile.name;
                return (
                  <article
                    key={post.id}
                    className="group relative h-full flex flex-col overflow-hidden rounded-xl border border-border/80 bg-paper/40 transition-all duration-200 hover:bg-panel hover:border-pass/45 hover:shadow-[0_10px_28px_-14px_rgba(20,32,43,0.12)]"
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
                            <span className="font-mono text-[11px] text-pass">
                              Field Note
                            </span>
                          )}
                          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                            <time
                              dateTime={new Date(
                                post.publishedAt,
                              ).toISOString()}
                            >
                              {new Date(post.publishedAt).toLocaleDateString(
                                "en-US",
                                {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                },
                              )}
                            </time>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {post.readTime}m
                            </span>
                          </div>
                        </div>

                        <h3 className="font-display text-xl font-semibold tracking-tight text-ink leading-snug">
                          <Link
                            to={`/blog/${post.slug}`}
                            prefetch="intent"
                            className="hover:text-pass transition-colors"
                          >
                            {post.title}
                          </Link>
                        </h3>

                        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-border/70 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-ink/70 truncate">
                          {authorLabel}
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
            </MobileSlider>
          </div>
        </section>
      )}

      {/* 6. Education — Refined Editorial Layout (slider on mobile, stacked editorial on desktop) */}
      {educations.length > 0 && (
        <section
          id="education"
          className="py-14 sm:py-24 px-4 sm:px-6 border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-start">
              {/* Left editorial header rail */}
              <div className="min-w-0 lg:col-span-4 lg:sticky lg:top-24 space-y-3">
                <div className="inline-flex items-center gap-2.5">
                  <span className="h-px w-6 bg-pass" aria-hidden="true" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-pass font-medium">
                    Academic Background
                  </span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
                  Education
                </h2>
                <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed max-w-[34ch]">
                  Formal foundation in computer science, systems thinking, and
                  software engineering.
                </p>
              </div>

              {/* Right refined degree cards */}
              <div className="min-w-0 w-full lg:col-span-8">
                <MobileSlider
                  label="Education"
                  desktopClassName="md:block md:space-y-5"
                >
                  {educations.map((edu) => (
                    <article
                      key={edu.id}
                      className="group relative h-full md:h-auto overflow-hidden rounded-xl border border-border/80 bg-panel shadow-[0_1px_2px_rgba(20,32,43,0.04)] transition-all duration-200 hover:border-pass/40 hover:shadow-[0_8px_24px_-12px_rgba(20,32,43,0.12)]"
                    >
                    {/* Delicate top emerald hairline */}
                    <div
                      aria-hidden="true"
                      className="h-[2px] w-full bg-gradient-to-r from-pass/75 via-pass/25 to-transparent"
                    />

                    <div className="p-6 sm:p-9 space-y-5">
                      {/* Quiet top row: graduation medallion, period, and location */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-2.5">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pass/8 text-pass ring-1 ring-pass/15">
                            <GraduationCap
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </span>
                          <span className="font-mono text-xs tracking-wide text-ink/80 font-medium">
                            {formatPeriod(
                              edu.startDate,
                              edu.endDate,
                              edu.current,
                            )}
                          </span>
                          {edu.current && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-pass/10 px-2.5 py-0.5 text-[11px] font-medium text-pass">
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-pass"
                                aria-hidden="true"
                              />
                              In progress
                            </span>
                          )}
                        </div>

                        {edu.location && (
                          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin
                              className="h-3.5 w-3.5 text-muted-foreground/75 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{edu.location}</span>
                          </span>
                        )}
                      </div>

                      {/* Primary typographic focal point */}
                      <div className="space-y-1.5">
                        <p className="text-sm font-medium text-pass tracking-tight">
                          {edu.institution}
                        </p>
                        <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink leading-snug">
                          {edu.degree}
                          {edu.field ? (
                            <span className="text-ink/70 font-normal">
                              {" "}
                              in {edu.field}
                            </span>
                          ) : null}
                        </h3>
                      </div>

                      {/* Description with subtle vertical editorial rule */}
                      {edu.description && (
                        <p className="pl-4 border-l-2 border-pass/25 text-sm sm:text-[15px] text-muted-foreground leading-relaxed max-w-[62ch]">
                          {edu.description}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
                </MobileSlider>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. Testimonials (slider on mobile, 3-column masonry on desktop) */}
      {testimonials.length > 0 && (
        <section
          id="testimonials"
          className="py-14 sm:py-20 px-4 sm:px-6 bg-panel border-b border-border"
        >
          <div className="max-w-6xl mx-auto">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink text-center mb-8 sm:mb-12">
              Endorsements
            </h2>
            <MobileSlider
              label="Endorsements"
              desktopClassName={
                testimonials.length === 1
                  ? "md:block max-w-md mx-auto"
                  : testimonials.length === 2
                    ? "md:block md:columns-2 md:gap-6 max-w-4xl mx-auto"
                    : "md:block md:columns-2 lg:columns-3 md:gap-6"
              }
              itemClassName="md:mb-6 md:break-inside-avoid"
            >
              {testimonials.map((item) => {
                const rating = Math.min(
                  5,
                  Math.max(1, Math.round(item.rating || 5)),
                );
                return (
                  <blockquote
                    key={item.id}
                    className="relative h-full md:h-auto flex flex-col justify-between border border-border bg-paper/45 p-6 transition-colors hover:border-pass/50"
                  >
                    <div>
                      {/* Subtle corner ticks matching the reference card framing */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-px -left-px h-2.5 w-2.5 border-t-2 border-l-2 border-ink/45"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-px -right-px h-2.5 w-2.5 border-b-2 border-r-2 border-ink/45"
                      />

                      {/* Top row: star rating + verified mark */}
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`${rating} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((starIdx) => (
                            <Star
                              key={starIdx}
                              className={`h-3.5 w-3.5 ${
                                starIdx <= rating
                                  ? "text-warn fill-warn"
                                  : "text-border fill-transparent"
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-pass/10 text-pass shrink-0"
                          title="Verified endorsement"
                          aria-hidden="true"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      {/* Quote body */}
                      <div className="space-y-1">
                        <span
                          aria-hidden="true"
                          className="block font-mono text-base leading-none text-pass/60 select-none"
                        >
                          “
                        </span>
                        <p className="text-sm leading-relaxed text-ink/85">
                          {item.content}
                        </p>
                      </div>
                    </div>

                    {/* Divider + author footer */}
                    <footer className="mt-5 pt-4 border-t border-border/80 flex items-center gap-3">
                      {item.avatarUrl ? (
                        <SmartImage
                          src={item.avatarUrl}
                          alt={item.name}
                          loading="lazy"
                          className="h-10 w-10 rounded-full object-cover border border-border shrink-0"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-ink/8 font-mono text-xs font-semibold text-ink shrink-0"
                        >
                          {getInitials(item.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink leading-tight truncate">
                          {item.name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground truncate">
                          {item.role}
                          {item.company ? ` · ${item.company}` : ""}
                        </p>
                      </div>
                    </footer>
                  </blockquote>
                );
              })}
            </MobileSlider>
          </div>
        </section>
      )}

      {/* 8. Contact — Direct details + Accessible Firestore-backed Form */}
      <section id="contact" className="py-16 sm:py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  Start a conversation
                </h2>
                <p className="mt-2 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-[46ch]">
                  Hiring for an SQA role, planning a release audit, or looking
                  for QA + web engineering support? Send a note directly or use
                  the links below.
                </p>
              </div>

              <dl className="space-y-4 text-sm border-t border-border pt-6">
                <div className="flex items-start gap-3">
                  <Mail
                    className="h-4 w-4 mt-0.5 text-pass shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${profile.email}`}
                        className="font-medium text-ink hover:text-pass transition-colors break-all"
                      >
                        {profile.email}
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1 rounded border border-border bg-panel px-2 py-0.5 text-xs text-muted-foreground hover:text-ink transition-colors"
                        aria-label="Copy email address"
                      >
                        {copiedEmail ? (
                          <>
                            <Check
                              className="h-3 w-3 text-pass"
                              aria-hidden="true"
                            />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                    </dd>
                  </div>
                </div>

                {profile.showPhone && profile.phone && (
                  <div className="flex items-start gap-3">
                    <Phone
                      className="h-4 w-4 mt-0.5 text-pass shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs text-muted-foreground">Phone</dt>
                      <dd>
                        <a
                          href={`tel:${profile.phone}`}
                          className="font-medium text-ink hover:text-pass transition-colors"
                        >
                          {profile.phone}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}

                {profile.location && (
                  <div className="flex items-start gap-3">
                    <MapPin
                      className="h-4 w-4 mt-0.5 text-pass shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs text-muted-foreground">
                        Location
                      </dt>
                      <dd className="font-medium text-ink">
                        {profile.location}
                      </dd>
                    </div>
                  </div>
                )}
              </dl>

              {socials.length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-2">
                  {socials.map((social) => (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-panel px-3.5 py-2 text-sm font-medium text-ink hover:border-pass/50 hover:text-pass transition-colors"
                    >
                      <SocialIcon icon={social.icon} className="h-4 w-4" />
                      <span>{social.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
