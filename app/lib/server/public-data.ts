import type { DocumentSnapshot } from "firebase-admin/firestore";
import { getAdminDb, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import {
  restCreateContactMessage,
  restGetDoc,
  restQueryPublished,
} from "~/lib/server/firestore-rest";
import {
  FALLBACK_BLOG_POSTS,
  FALLBACK_EDUCATIONS,
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_SITE_SETTINGS,
  FALLBACK_SKILLS_BY_GROUP,
  FALLBACK_SOCIALS,
  FALLBACK_TESTIMONIALS,
} from "~/lib/fallback-data";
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
  Testimonial,
} from "~/types";

const SERVER_TIMEOUT_MS = 5000;
const SERVER_CACHE_TTL_MS = 300_000; // 5 minutes
const SERVER_STALE_REFRESH_MS = 30_000; // 30 seconds background SWR

interface ServerCacheEntry<T> {
  data: T;
  fetchedAt: number;
}

// Store cache on globalThis so Vite dev SSR module reloads never wipe cached Firestore reads
const globalStore = globalThis as unknown as {
  __portfolioServerCache?: Map<string, ServerCacheEntry<unknown>>;
  __portfolioServerInFlight?: Map<string, Promise<unknown>>;
};

const serverCache = (globalStore.__portfolioServerCache ??= new Map());
const serverInFlight = (globalStore.__portfolioServerInFlight ??= new Map());

export function invalidatePublicServerCache(): void {
  serverCache.clear();
}

function setServerCache<T>(key: string, data: T): void {
  if (process.env.NODE_ENV === "test") return;
  serverCache.set(key, { data, fetchedAt: Date.now() });
}

async function runServerCached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  if (process.env.NODE_ENV === "test") {
    return fetcher();
  }

  const cached = serverCache.get(key) as ServerCacheEntry<T> | undefined;
  if (cached) {
    const age = Date.now() - cached.fetchedAt;
    if (age < SERVER_CACHE_TTL_MS) {
      if (age > SERVER_STALE_REFRESH_MS && !serverInFlight.has(key)) {
        const bg = fetcher()
          .then((fresh) => {
            setServerCache(key, fresh);
            return fresh;
          })
          .catch(() => cached.data)
          .finally(() => serverInFlight.delete(key));
        serverInFlight.set(key, bg);
      }
      return cached.data;
    }
  }

  const existing = serverInFlight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = fetcher()
    .then((fresh) => {
      setServerCache(key, fresh);
      return fresh;
    })
    .finally(() => {
      serverInFlight.delete(key);
    });

  serverInFlight.set(key, promise);
  return promise;
}

function withTimeout<T>(promise: Promise<T>, ms = SERVER_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Firestore server request timed out")), ms)
    ),
  ]);
}

function serializeDoc<T extends { id: string }>(snap: DocumentSnapshot | undefined): T | null {
  if (!snap || !snap.exists) return null;
  const data = snap.data();
  if (!data) return null;
  return {
    id: snap.id,
    ...data,
    createdAt: data.createdAt?.toMillis?.() ?? data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() ?? data.updatedAt ?? Date.now(),
    publishedAt: data.publishedAt?.toMillis?.() ?? data.publishedAt,
  } as unknown as T;
}

function sortNewestFirst<T extends { createdAt?: number; updatedAt?: number; order?: number }>(
  docs: readonly T[]
): T[] {
  return [...docs].sort((a, b) => {
    const createdDiff = (b.createdAt ?? 0) - (a.createdAt ?? 0);
    if (createdDiff !== 0) return createdDiff;
    const updatedDiff = (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    if (updatedDiff !== 0) return updatedDiff;
    return (b.order ?? 0) - (a.order ?? 0);
  });
}

function sortPublished<T extends { order?: number; createdAt?: number }>(docs: T[]): T[] {
  return docs.sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (b.createdAt ?? 0) - (a.createdAt ?? 0);
  });
}

async function getDocLive<T extends { id: string }>(
  collectionName: string,
  docId: string
): Promise<T | null> {
  if (hasValidAdminCredentials()) {
    const db = await getAdminDb();
    const snap = await withTimeout(db.collection(collectionName).doc(docId).get());
    return serializeDoc<T>(snap);
  }
  return restGetDoc<T>(collectionName, docId);
}

async function queryPublishedLive<
  T extends { id: string; isPublished?: boolean; order?: number; createdAt?: number }
>(collectionName: string, options?: { limit?: number; slug?: string }): Promise<T[]> {
  if (hasValidAdminCredentials()) {
    const db = await getAdminDb();
    let ref: FirebaseFirestore.Query = db
      .collection(collectionName)
      .where("isPublished", "==", true);
    if (options?.slug) {
      ref = ref.where("slug", "==", options.slug);
    }
    const snap = await withTimeout(ref.get());
    const docs = snap.docs
      .map((d) => serializeDoc<T>(d))
      .filter((d): d is T => d !== null);
    const sorted = sortPublished(docs);
    return options?.limit ? sorted.slice(0, options.limit) : sorted;
  }

  return restQueryPublished<T>(collectionName, options);
}

export interface PublicLayoutData {
  profile: Profile;
  siteSettings: SiteSettings;
  socials: Social[];
  dataSource: "firestore" | "seed-fallback";
}

export async function getPublicLayoutData(): Promise<PublicLayoutData> {
  return runServerCached("public:layout", async () => {
    try {
      const [profile, siteSettings, socials] = await Promise.all([
        getDocLive<Profile>("profile", "main"),
        getDocLive<SiteSettings>("site", "main"),
        queryPublishedLive<Social>("socials"),
      ]);

      if (!profile || !profile.isPublished) {
        return {
          profile: FALLBACK_PROFILE,
          siteSettings:
            siteSettings && siteSettings.isPublished ? siteSettings : FALLBACK_SITE_SETTINGS,
          socials: socials.length > 0 ? socials : FALLBACK_SOCIALS,
          dataSource: "seed-fallback" as const,
        };
      }

      return {
        profile,
        siteSettings:
          siteSettings && siteSettings.isPublished ? siteSettings : FALLBACK_SITE_SETTINGS,
        socials,
        dataSource: "firestore" as const,
      };
    } catch (error) {
      console.warn(
        "Falling back to local seed data for public layout:",
        error instanceof Error ? error.message : error
      );
      return {
        profile: FALLBACK_PROFILE,
        siteSettings: FALLBACK_SITE_SETTINGS,
        socials: FALLBACK_SOCIALS,
        dataSource: "seed-fallback" as const,
      };
    }
  });
}

export interface HomePageData {
  profile: Profile;
  siteSettings: SiteSettings;
  skillsByGroup: Array<SkillGroup & { skills: Skill[] }>;
  experiences: Experience[];
  educations: Education[];
  projects: Project[];
  allProjects: Project[];
  blogPosts: BlogPost[];
  allBlogPosts: BlogPost[];
  testimonials: Testimonial[];
  socials: Social[];
  dataSource: "firestore" | "seed-fallback";
}

export async function getHomePageData(): Promise<HomePageData> {
  return runServerCached("public:home", async () => {
    try {
      const [
        profile,
        siteSettings,
        skillGroups,
        allSkills,
        experiences,
        educations,
        allProjects,
        allBlogPosts,
        testimonials,
        socials,
      ] = await Promise.all([
        getDocLive<Profile>("profile", "main"),
        getDocLive<SiteSettings>("site", "main"),
        queryPublishedLive<SkillGroup>("skillGroups"),
        queryPublishedLive<Skill>("skills"),
        queryPublishedLive<Experience>("experiences"),
        queryPublishedLive<Education>("educations"),
        queryPublishedLive<Project>("projects", { limit: 50 }),
        queryPublishedLive<BlogPost>("blogPosts", { limit: 50 }),
        queryPublishedLive<Testimonial>("testimonials"),
        queryPublishedLive<Social>("socials"),
      ]);

      if (!profile || !profile.isPublished) {
        const fallbackProjectsSorted = sortNewestFirst(FALLBACK_PROJECTS);
        return {
          profile: FALLBACK_PROFILE,
          siteSettings: FALLBACK_SITE_SETTINGS,
          skillsByGroup: FALLBACK_SKILLS_BY_GROUP,
          experiences: FALLBACK_EXPERIENCES,
          educations: FALLBACK_EDUCATIONS,
          projects: fallbackProjectsSorted.slice(0, 8),
          allProjects: fallbackProjectsSorted,
          blogPosts: FALLBACK_BLOG_POSTS.slice(0, 3),
          allBlogPosts: FALLBACK_BLOG_POSTS,
          testimonials: FALLBACK_TESTIMONIALS,
          socials: FALLBACK_SOCIALS,
          dataSource: "seed-fallback" as const,
        };
      }

      const resolvedSite =
        siteSettings && siteSettings.isPublished ? siteSettings : FALLBACK_SITE_SETTINGS;

      const sortedProjects = sortNewestFirst(allProjects);

      const skillsByGroup = skillGroups.map((group) => ({
        ...group,
        skills: allSkills.filter((skill) => skill.groupId === group.id),
      }));

      // Cross-seed sibling server caches so /work, /work/:slug, /blog, /blog/:slug hit in 0ms
      setServerCache("public:layout", {
        profile,
        siteSettings: resolvedSite,
        socials,
        dataSource: "firestore" as const,
      });
      setServerCache("public:projects", {
        projects:
          sortedProjects.length > 0 ? sortedProjects : sortNewestFirst(FALLBACK_PROJECTS),
        siteSettings: resolvedSite,
      });
      setServerCache("public:blog", {
        posts: allBlogPosts,
        siteSettings: resolvedSite,
        profile,
        socials,
      });
      for (const project of sortedProjects) {
        setServerCache(`public:project:${project.slug}`, {
          project,
          siteSettings: resolvedSite,
        });
      }
      for (const post of allBlogPosts) {
        setServerCache(`public:blog:${post.slug}`, {
          post,
          siteSettings: resolvedSite,
          profile,
          socials,
        });
      }

      return {
        profile,
        siteSettings: resolvedSite,
        skillsByGroup,
        experiences,
        educations,
        projects: sortedProjects.slice(0, 8),
        allProjects: sortedProjects,
        blogPosts: allBlogPosts.slice(0, 3),
        allBlogPosts,
        testimonials,
        socials,
        dataSource: "firestore" as const,
      };
    } catch (error) {
      console.warn(
        "Falling back to local seed data for home page:",
        error instanceof Error ? error.message : error
      );
      const fallbackProjectsSorted = sortNewestFirst(FALLBACK_PROJECTS);
      return {
        profile: FALLBACK_PROFILE,
        siteSettings: FALLBACK_SITE_SETTINGS,
        skillsByGroup: FALLBACK_SKILLS_BY_GROUP,
        experiences: FALLBACK_EXPERIENCES,
        educations: FALLBACK_EDUCATIONS,
        projects: fallbackProjectsSorted.slice(0, 8),
        allProjects: fallbackProjectsSorted,
        blogPosts: FALLBACK_BLOG_POSTS.slice(0, 3),
        allBlogPosts: FALLBACK_BLOG_POSTS,
        testimonials: FALLBACK_TESTIMONIALS,
        socials: FALLBACK_SOCIALS,
        dataSource: "seed-fallback" as const,
      };
    }
  });
}

export async function getPublishedProjects(): Promise<{
  projects: Project[];
  siteSettings: SiteSettings;
}> {
  return runServerCached("public:projects", async () => {
    try {
      const [projects, siteSettings] = await Promise.all([
        queryPublishedLive<Project>("projects", { limit: 50 }),
        getDocLive<SiteSettings>("site", "main"),
      ]);
      const resolvedSite = siteSettings ?? FALLBACK_SITE_SETTINGS;
      const list = sortNewestFirst(projects.length > 0 ? projects : FALLBACK_PROJECTS);
      for (const project of list) {
        setServerCache(`public:project:${project.slug}`, {
          project,
          siteSettings: resolvedSite,
        });
      }
      return {
        projects: list,
        siteSettings: resolvedSite,
      };
    } catch {
      return {
        projects: sortNewestFirst(FALLBACK_PROJECTS),
        siteSettings: FALLBACK_SITE_SETTINGS,
      };
    }
  });
}

export async function getPublishedProjectBySlug(
  slug: string
): Promise<{ project: Project | null; siteSettings: SiteSettings }> {
  return runServerCached(`public:project:${slug}`, async () => {
    const cachedList = serverCache.get("public:projects") as
      | ServerCacheEntry<{ projects: Project[]; siteSettings: SiteSettings }>
      | undefined;
    if (cachedList && Date.now() - cachedList.fetchedAt < SERVER_CACHE_TTL_MS) {
      const found = cachedList.data.projects.find((p) => p.slug === slug);
      if (found) {
        return { project: found, siteSettings: cachedList.data.siteSettings };
      }
    }

    try {
      const [matches, siteSettings] = await Promise.all([
        queryPublishedLive<Project>("projects", { slug, limit: 1 }),
        getDocLive<SiteSettings>("site", "main"),
      ]);
      const resolvedSite = siteSettings ?? FALLBACK_SITE_SETTINGS;
      if (matches[0]) {
        return { project: matches[0], siteSettings: resolvedSite };
      }
      const fallbackMatch = FALLBACK_PROJECTS.find((p) => p.slug === slug) ?? null;
      return { project: fallbackMatch, siteSettings: resolvedSite };
    } catch {
      const fallbackMatch = FALLBACK_PROJECTS.find((p) => p.slug === slug) ?? null;
      return { project: fallbackMatch, siteSettings: FALLBACK_SITE_SETTINGS };
    }
  });
}

export async function getPublishedBlogPosts(): Promise<{
  posts: BlogPost[];
  siteSettings: SiteSettings;
  profile: Profile;
  socials: Social[];
}> {
  return runServerCached("public:blog", async () => {
    const layout = await getPublicLayoutData();
    try {
      const posts = await queryPublishedLive<BlogPost>("blogPosts", { limit: 50 });
      for (const post of posts) {
        setServerCache(`public:blog:${post.slug}`, {
          post,
          siteSettings: layout.siteSettings,
          profile: layout.profile,
          socials: layout.socials,
        });
      }
      return {
        posts,
        siteSettings: layout.siteSettings,
        profile: layout.profile,
        socials: layout.socials,
      };
    } catch {
      return {
        posts: FALLBACK_BLOG_POSTS,
        siteSettings: layout.siteSettings,
        profile: layout.profile,
        socials: layout.socials,
      };
    }
  });
}

export async function getPublishedBlogPostBySlug(
  slug: string
): Promise<{
  post: BlogPost | null;
  siteSettings: SiteSettings;
  profile: Profile;
  socials: Social[];
}> {
  return runServerCached(`public:blog:${slug}`, async () => {
    const cachedList = serverCache.get("public:blog") as
      | ServerCacheEntry<{
          posts: BlogPost[];
          siteSettings: SiteSettings;
          profile: Profile;
          socials: Social[];
        }>
      | undefined;
    if (cachedList && Date.now() - cachedList.fetchedAt < SERVER_CACHE_TTL_MS) {
      const found = cachedList.data.posts.find((p) => p.slug === slug);
      if (found) {
        return {
          post: found,
          siteSettings: cachedList.data.siteSettings,
          profile: cachedList.data.profile,
          socials: cachedList.data.socials,
        };
      }
    }

    const layout = await getPublicLayoutData();
    try {
      const matches = await queryPublishedLive<BlogPost>("blogPosts", { slug, limit: 1 });
      return {
        post: matches[0] ?? null,
        siteSettings: layout.siteSettings,
        profile: layout.profile,
        socials: layout.socials,
      };
    } catch {
      return {
        post: null,
        siteSettings: layout.siteSettings,
        profile: layout.profile,
        socials: layout.socials,
      };
    }
  });
}

export async function saveContactMessageServer(input: {
  name: string;
  email: string;
  subject: string;
  body: string;
}): Promise<string> {
  if (hasValidAdminCredentials()) {
    const [{ FieldValue }, db] = await Promise.all([
      import("firebase-admin/firestore"),
      getAdminDb(),
    ]);
    const ref = db.collection("messages").doc();
    await withTimeout(
      ref.set({
        name: input.name,
        email: input.email,
        subject: input.subject,
        body: input.body,
        read: false,
        archived: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
    );
    return ref.id;
  }

  return restCreateContactMessage(input);
}
