import type { MetaDescriptor } from "react-router";
import type {
  BlogPost,
  Education,
  Experience,
  Profile,
  Project,
  SiteSettings,
  Skill,
  SkillGroup,
  Social,
} from "~/types";
import type { ResolvedBlogAuthor } from "~/lib/blog-author";
import { normalizeImageUrl } from "~/lib/image-url";

export const DEFAULT_SITE_URL = "https://tanvirul-s-portfolio-wkl2.vercel.app";

export const CORE_SEO_KEYWORDS = [
  "Tanvirul Hasan",
  "Software Quality Assurance Engineer",
  "SQA Engineer",
  "QA Engineer",
  "QA Automation Engineer",
  "Manual Testing",
  "Automated Testing",
  "Regression Testing",
  "API Testing",
  "Test Case Design",
  "Bug Reporting",
  "Defect Tracking",
  "Selenium",
  "Postman",
  "Jira",
  "TestRail",
  "Software Testing Portfolio",
  "Full-Stack Web Developer",
  "QA Engineer Bangladesh",
  "SQA Engineer Dhaka",
] as const;

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function resolveSiteUrl(request?: Request): string {
  const envSiteUrl =
    (typeof process !== "undefined" &&
      (process.env.SITE_URL?.trim() || process.env.PUBLIC_SITE_URL?.trim())) ||
    "";
  if (envSiteUrl) {
    return stripTrailingSlash(
      /^https?:\/\//i.test(envSiteUrl) ? envSiteUrl : `https://${envSiteUrl}`
    );
  }

  const vercelProd =
    (typeof process !== "undefined" &&
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) ||
    "";
  if (vercelProd) {
    return stripTrailingSlash(
      /^https?:\/\//i.test(vercelProd) ? vercelProd : `https://${vercelProd}`
    );
  }

  if (request) {
    try {
      const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
      const parsed = new URL(request.url);
      const host = forwardedHost || parsed.host;
      if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
        const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
        const proto = forwardedProto || parsed.protocol.replace(/:$/, "") || "https";
        return stripTrailingSlash(`${proto}://${host}`);
      }
    } catch {
      // Fall through to default production URL
    }
  }

  return DEFAULT_SITE_URL;
}

export function buildCanonicalUrl(siteUrl: string, pathname: string): string {
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  const cleanPath = pathname === "/" ? "" : `/${pathname.replace(/^\/+|\/+$/g, "")}`;
  return `${base}${cleanPath}` || base;
}

export function resolveOgImageUrl(siteUrl: string, candidate?: string | null): string {
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  const trimmed = normalizeImageUrl(candidate);
  if (trimmed && /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed && trimmed.startsWith("/")) {
    return `${base}${trimmed}`;
  }
  return `${base}/og-image.png`;
}

export function mergeKeywords(
  ...groups: Array<string | readonly string[] | undefined | null>
): string {
  const seen = new Set<string>();
  const result: string[] = [];

  const add = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  for (const group of groups) {
    if (!group) continue;
    if (typeof group === "string") {
      for (const part of group.split(",")) add(part);
    } else {
      for (const item of group) add(item);
    }
  }

  return result.slice(0, 28).join(", ");
}

export interface SeoMetaOptions {
  title: string;
  description: string;
  pathname: string;
  siteUrl?: string;
  siteName?: string;
  keywords?: Array<string | readonly string[] | undefined | null>;
  author?: string;
  type?: "website" | "article" | "profile";
  image?: string;
  imageAlt?: string;
  noIndex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
}

export function buildSeoMeta(options: SeoMetaOptions): MetaDescriptor[] {
  const siteUrl = stripTrailingSlash(options.siteUrl || DEFAULT_SITE_URL);
  const siteName = options.siteName || "Tanvirul Hasan";
  const canonicalUrl = buildCanonicalUrl(siteUrl, options.pathname);
  const ogImage = resolveOgImageUrl(siteUrl, options.image);
  const ogImageAlt = options.imageAlt || options.title;
  const author = options.author || "Tanvirul Hasan";
  const type = options.type || "website";
  const keywords = mergeKeywords(...(options.keywords || []), CORE_SEO_KEYWORDS);
  const robots = options.noIndex
    ? "noindex, nofollow"
    : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

  const descriptors: MetaDescriptor[] = [
    { title: options.title },
    { name: "description", content: options.description },
    { name: "keywords", content: keywords },
    { name: "author", content: author },
    { name: "robots", content: robots },
    { name: "theme-color", content: "#EEF2F4" },
    { tagName: "link", rel: "canonical", href: canonicalUrl },
    { property: "og:site_name", content: siteName },
    { property: "og:locale", content: "en_US" },
    { property: "og:type", content: type },
    { property: "og:url", content: canonicalUrl },
    { property: "og:title", content: options.title },
    { property: "og:description", content: options.description },
    { property: "og:image", content: ogImage },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: ogImageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: options.title },
    { name: "twitter:description", content: options.description },
    { name: "twitter:image", content: ogImage },
    { name: "twitter:image:alt", content: ogImageAlt },
  ];

  if (type === "article") {
    if (options.publishedTime) {
      descriptors.push({ property: "article:published_time", content: options.publishedTime });
    }
    if (options.modifiedTime) {
      descriptors.push({ property: "article:modified_time", content: options.modifiedTime });
    }
    descriptors.push({ property: "article:author", content: author });
    for (const tag of options.tags || []) {
      const cleanTag = tag.trim();
      if (cleanTag) {
        descriptors.push({ property: "article:tag", content: cleanTag });
      }
    }
  }

  return descriptors;
}

export function buildBreadcrumbJsonLd(
  siteUrl: string,
  items: Array<{ name: string; path: string }>
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(siteUrl, item.path),
    })),
  };
}

export function buildHomeJsonLd(params: {
  siteUrl: string;
  profile: Profile;
  siteSettings: SiteSettings;
  socials: Social[];
  skillsByGroup: Array<SkillGroup & { skills: Skill[] }>;
  experiences: Experience[];
  educations: Education[];
  projects: Project[];
}) {
  const { siteUrl, profile, siteSettings, socials, skillsByGroup, experiences, educations, projects } =
    params;
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  const personId = `${base}/#person`;
  const websiteId = `${base}/#website`;

  const skillNames = skillsByGroup.flatMap((g) => g.skills.map((s) => s.name));
  const knowsAbout = Array.from(
    new Set([
      "Software Quality Assurance",
      "Manual Testing",
      "Automated Testing",
      "Test Case Design",
      "API Testing",
      "Regression Testing",
      "Web Development",
      ...skillNames,
    ])
  );

  const currentRole = experiences.find((e) => e.current) || experiences[0];
  const sameAs = socials.map((s) => s.url).filter((u) => /^https?:\/\//i.test(u));

  const personNode: Record<string, unknown> = {
    "@type": "Person",
    "@id": personId,
    name: profile.name,
    jobTitle: profile.title,
    description: profile.summary,
    url: base,
    email: profile.email ? `mailto:${profile.email}` : undefined,
    image: resolveOgImageUrl(base, profile.avatarUrl || siteSettings.ogImageUrl),
    sameAs,
    knowsAbout,
    address: profile.location
      ? {
          "@type": "PostalAddress",
          addressLocality: profile.location,
        }
      : undefined,
    worksFor: currentRole
      ? {
          "@type": "Organization",
          name: currentRole.company,
        }
      : undefined,
    alumniOf:
      educations.length > 0
        ? educations.map((edu) => ({
            "@type": "CollegeOrUniversity",
            name: edu.institution,
          }))
        : undefined,
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: base,
        name: siteSettings.siteName || profile.name,
        description: siteSettings.metaDescription || siteSettings.siteDescription,
        inLanguage: "en-US",
        publisher: { "@id": personId },
      },
      {
        "@type": "ProfilePage",
        "@id": `${base}/#profilepage`,
        url: base,
        name: siteSettings.metaTitle || `${profile.name} — ${profile.title}`,
        description: siteSettings.metaDescription || profile.summary,
        inLanguage: "en-US",
        isPartOf: { "@id": websiteId },
        mainEntity: { "@id": personId },
      },
      personNode,
      ...(projects.length > 0
        ? [
            {
              "@type": "ItemList",
              name: "Software QA & Engineering Case Files",
              itemListElement: projects.map((project, idx) => ({
                "@type": "ListItem",
                position: idx + 1,
                url: buildCanonicalUrl(base, `/work/${project.slug}`),
                name: project.title,
              })),
            },
          ]
        : []),
    ],
  };
}

export function buildWorkIndexJsonLd(params: {
  siteUrl: string;
  siteSettings: SiteSettings;
  projects: Project[];
}) {
  const { siteUrl, siteSettings, projects } = params;
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        url: buildCanonicalUrl(base, "/work"),
        name: `QA Case Files & Projects — ${siteSettings.siteName || "Tanvirul Hasan"}`,
        description:
          "Software Quality Assurance case files, test automation suites, API verification reports, and web engineering projects.",
        inLanguage: "en-US",
      },
      buildBreadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Case Files", path: "/work" },
      ]),
      {
        "@type": "ItemList",
        itemListElement: projects.map((project, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: buildCanonicalUrl(base, `/work/${project.slug}`),
          name: project.title,
        })),
      },
    ],
  };
}

export function buildProjectDetailJsonLd(params: {
  siteUrl: string;
  siteSettings: SiteSettings;
  project: Project;
}) {
  const { siteUrl, siteSettings, project } = params;
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  const url = buildCanonicalUrl(base, `/work/${project.slug}`);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": project.repoUrl ? "SoftwareSourceCode" : "CreativeWork",
        url,
        name: project.title,
        headline: project.title,
        description: project.shortDescription,
        image: resolveOgImageUrl(base, project.coverImageUrl || siteSettings.ogImageUrl),
        keywords: mergeKeywords(project.technologies, [
          "Software Quality Assurance",
          "QA Case Study",
        ]),
        programmingLanguage: project.technologies,
        codeRepository: project.repoUrl || undefined,
        dateCreated: project.createdAt ? new Date(project.createdAt).toISOString() : undefined,
        dateModified: project.updatedAt ? new Date(project.updatedAt).toISOString() : undefined,
        author: {
          "@type": "Person",
          name: siteSettings.siteName || "Tanvirul Hasan",
          url: base,
        },
        inLanguage: "en-US",
      },
      buildBreadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Case Files", path: "/work" },
        { name: project.title, path: `/work/${project.slug}` },
      ]),
    ],
  };
}

export function buildBlogIndexJsonLd(params: {
  siteUrl: string;
  siteSettings: SiteSettings;
  profile: Profile;
  posts: BlogPost[];
}) {
  const { siteUrl, siteSettings, profile, posts } = params;
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        url: buildCanonicalUrl(base, "/blog"),
        name: `QA & Engineering Blog — ${siteSettings.siteName || profile.name}`,
        description:
          "Technical articles and field notes on software quality assurance, manual & automated testing, API verification, and web development.",
        inLanguage: "en-US",
        author: {
          "@type": "Person",
          name: profile.name,
          jobTitle: profile.title,
          url: base,
        },
        blogPost: posts.slice(0, 20).map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          url: buildCanonicalUrl(base, `/blog/${post.slug}`),
          datePublished: new Date(post.publishedAt).toISOString(),
          description: post.excerpt,
        })),
      },
      buildBreadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Writing", path: "/blog" },
      ]),
    ],
  };
}

export function buildBlogPostJsonLd(params: {
  siteUrl: string;
  siteSettings: SiteSettings;
  post: BlogPost;
  author: ResolvedBlogAuthor;
}) {
  const { siteUrl, siteSettings, post, author } = params;
  const base = stripTrailingSlash(siteUrl || DEFAULT_SITE_URL);
  const url = buildCanonicalUrl(base, `/blog/${post.slug}`);
  const wordCount = post.content.trim().split(/\s+/).filter(Boolean).length;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": url,
        },
        url,
        headline: post.seoTitle || post.title,
        description: post.seoDescription || post.excerpt,
        image: resolveOgImageUrl(base, post.coverImageUrl || siteSettings.ogImageUrl),
        datePublished: new Date(post.publishedAt).toISOString(),
        dateModified: new Date(post.updatedAt || post.publishedAt).toISOString(),
        wordCount,
        timeRequired: `PT${Math.max(1, post.readTime || 1)}M`,
        keywords: mergeKeywords(post.tags, ["Software Quality Assurance", "QA Engineering"]),
        articleSection: post.tags[0] || "Software Quality Assurance",
        inLanguage: "en-US",
        author: {
          "@type": "Person",
          name: author.name,
          jobTitle: author.title || undefined,
          description: author.summary || undefined,
          image: author.avatarUrl || undefined,
          url: author.isCustom ? undefined : base,
          sameAs:
            author.socials.length > 0
              ? author.socials.map((s) => s.url).filter((u) => /^https?:\/\//i.test(u))
              : undefined,
        },
        publisher: {
          "@type": "Person",
          name: siteSettings.siteName || "Tanvirul Hasan",
          url: base,
        },
      },
      buildBreadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Writing", path: "/blog" },
        { name: post.title, path: `/blog/${post.slug}` },
      ]),
    ],
  };
}
