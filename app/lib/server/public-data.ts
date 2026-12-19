import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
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
    const db = getAdminDb();
    const snap = await withTimeout(db.collection(collectionName).doc(docId).get());
    return serializeDoc<T>(snap);
  }
  return restGetDoc<T>(collectionName, docId);
}

async function queryPublishedLive<
  T extends { id: string; isPublished?: boolean; order?: number; createdAt?: number }
>(collectionName: string, options?: { limit?: number; slug?: string }): Promise<T[]> {
  if (hasValidAdminCredentials()) {
    const db = getAdminDb();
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
        dataSource: "seed-fallback",
      };
    }

    return {
      profile,
      siteSettings:
        siteSettings && siteSettings.isPublished ? siteSettings : FALLBACK_SITE_SETTINGS,
      socials,
      dataSource: "firestore",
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
      dataSource: "seed-fallback",
    };
  }
}

export interface HomePageData {
  profile: Profile;
  siteSettings: SiteSettings;
  skillsByGroup: Array<SkillGroup & { skills: Skill[] }>;
  experiences: Experience[];
  educations: Education[];
  projects: Project[];
  blogPosts: BlogPost[];
  testimonials: Testimonial[];
  socials: Social[];
  dataSource: "firestore" | "seed-fallback";
}

export async function getHomePageData(): Promise<HomePageData> {
  try {
    const [
      profile,
      siteSettings,
      skillGroups,
      allSkills,
      experiences,
      educations,
      projects,
      blogPosts,
      testimonials,
      socials,
    ] = await Promise.all([
      getDocLive<Profile>("profile", "main"),
      getDocLive<SiteSettings>("site", "main"),
      queryPublishedLive<SkillGroup>("skillGroups"),
      queryPublishedLive<Skill>("skills"),
      queryPublishedLive<Experience>("experiences"),
      queryPublishedLive<Education>("educations"),
      queryPublishedLive<Project>("projects", { limit: 6 }),
      queryPublishedLive<BlogPost>("blogPosts", { limit: 3 }),
      queryPublishedLive<Testimonial>("testimonials"),
      queryPublishedLive<Social>("socials"),
    ]);

    if (!profile || !profile.isPublished) {
      return {
        profile: FALLBACK_PROFILE,
        siteSettings: FALLBACK_SITE_SETTINGS,
        skillsByGroup: FALLBACK_SKILLS_BY_GROUP,
        experiences: FALLBACK_EXPERIENCES,
        educations: FALLBACK_EDUCATIONS,
        projects: FALLBACK_PROJECTS,
        blogPosts: FALLBACK_BLOG_POSTS,
        testimonials: FALLBACK_TESTIMONIALS,
        socials: FALLBACK_SOCIALS,
        dataSource: "seed-fallback",
      };
    }

    const skillsByGroup = skillGroups.map((group) => ({
      ...group,
      skills: allSkills.filter((skill) => skill.groupId === group.id),
    }));

    return {
      profile,
      siteSettings:
        siteSettings && siteSettings.isPublished ? siteSettings : FALLBACK_SITE_SETTINGS,
      skillsByGroup,
      experiences,
      educations,
      projects,
      blogPosts,
      testimonials,
      socials,
      dataSource: "firestore",
    };
  } catch (error) {
    console.warn(
      "Falling back to local seed data for home page:",
      error instanceof Error ? error.message : error
    );
    return {
      profile: FALLBACK_PROFILE,
      siteSettings: FALLBACK_SITE_SETTINGS,
      skillsByGroup: FALLBACK_SKILLS_BY_GROUP,
      experiences: FALLBACK_EXPERIENCES,
      educations: FALLBACK_EDUCATIONS,
      projects: FALLBACK_PROJECTS,
      blogPosts: FALLBACK_BLOG_POSTS,
      testimonials: FALLBACK_TESTIMONIALS,
      socials: FALLBACK_SOCIALS,
      dataSource: "seed-fallback",
    };
  }
}

export async function getPublishedProjects(): Promise<{
  projects: Project[];
  siteSettings: SiteSettings;
}> {
  try {
    const [projects, siteSettings] = await Promise.all([
      queryPublishedLive<Project>("projects", { limit: 50 }),
      getDocLive<SiteSettings>("site", "main"),
    ]);
    return {
      projects: projects.length > 0 ? projects : FALLBACK_PROJECTS,
      siteSettings: siteSettings ?? FALLBACK_SITE_SETTINGS,
    };
  } catch {
    return { projects: FALLBACK_PROJECTS, siteSettings: FALLBACK_SITE_SETTINGS };
  }
}

export async function getPublishedProjectBySlug(
  slug: string
): Promise<{ project: Project | null; siteSettings: SiteSettings }> {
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
}

export async function getPublishedBlogPosts(): Promise<{
  posts: BlogPost[];
  siteSettings: SiteSettings;
}> {
  try {
    const [posts, siteSettings] = await Promise.all([
      queryPublishedLive<BlogPost>("blogPosts", { limit: 50 }),
      getDocLive<SiteSettings>("site", "main"),
    ]);
    return { posts, siteSettings: siteSettings ?? FALLBACK_SITE_SETTINGS };
  } catch {
    return { posts: FALLBACK_BLOG_POSTS, siteSettings: FALLBACK_SITE_SETTINGS };
  }
}

export async function getPublishedBlogPostBySlug(
  slug: string
): Promise<{ post: BlogPost | null; siteSettings: SiteSettings }> {
  try {
    const [matches, siteSettings] = await Promise.all([
      queryPublishedLive<BlogPost>("blogPosts", { slug, limit: 1 }),
      getDocLive<SiteSettings>("site", "main"),
    ]);
    return { post: matches[0] ?? null, siteSettings: siteSettings ?? FALLBACK_SITE_SETTINGS };
  } catch {
    return { post: null, siteSettings: FALLBACK_SITE_SETTINGS };
  }
}

export async function saveContactMessageServer(input: {
  name: string;
  email: string;
  subject: string;
  body: string;
}): Promise<string> {
  if (hasValidAdminCredentials()) {
    const db = getAdminDb();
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
