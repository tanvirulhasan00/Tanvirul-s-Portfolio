import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  DocumentSnapshot,
  QueryConstraint,
  writeBatch,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import {
  FIREBASE_DATABASE_ID,
  firebaseConfig,
  getFirebaseAuth,
  getFirebaseDb,
} from "~/lib/firebase/client";
import { raceWithTimeout } from "~/lib/race-timeout";
import { clearPublicClientCache } from "~/lib/client-route-cache";
import {
  FALLBACK_EDUCATIONS,
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_SITE_SETTINGS,
  FALLBACK_SKILLS_BY_GROUP,
  FALLBACK_SOCIALS,
} from "~/lib/fallback-data";
import type {
  Profile,
  SiteSettings,
  Social,
  SkillGroup,
  Skill,
  Experience,
  Education,
  Project,
  Testimonial,
  BlogPost,
  Message,
  AdminUser,
  PublicQueryFilters,
} from "~/types";

let _db: ReturnType<typeof getFirebaseDb> | null = null;
function getDb() {
  if (!_db) _db = getFirebaseDb();
  return _db;
}

const CLIENT_READ_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 60_000;
const STALE_REFRESH_MS = 15_000;

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const readCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
let authReadyPromise: Promise<void> | null = null;

function invalidateCache(prefix?: string) {
  clearPublicClientCache();
  if (typeof window !== "undefined") {
    fetch("/api/cache/revalidate", { method: "POST", credentials: "same-origin" }).catch(() => {});
  }
  if (!prefix) {
    readCache.clear();
    return;
  }
  for (const key of readCache.keys()) {
    if (key.startsWith(prefix)) {
      readCache.delete(key);
    }
  }
}

async function ensureAuthReady(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!authReadyPromise) {
    authReadyPromise = getFirebaseAuth()
      .authStateReady()
      .catch(() => {
        // Ignore if auth is not initialized in non-browser contexts
      });
  }
  await authReadyPromise;
}

async function diagnoseMissingDatabase(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const projectId = firebaseConfig.projectId;
  if (!projectId) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(
        FIREBASE_DATABASE_ID
      )}/documents/profile/main`,
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (res.status === 404) {
      const body = await res.json().catch(() => null);
      const msg = String(body?.error?.message || "");
      if (/database .* does not exist/i.test(msg)) {
        return `Firestore database "${FIREBASE_DATABASE_ID}" does not exist in project "${projectId}".`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchUncached<T>(cacheKey: string, operation: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(cacheKey);
  if (existing) return existing as Promise<T>;

  const promise = (async () => {
    await ensureAuthReady();
    try {
      const result = await raceWithTimeout(operation(), CLIENT_READ_TIMEOUT_MS);
      readCache.set(cacheKey, { data: result, fetchedAt: Date.now() });
      return result;
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (/offline|timed out|unavailable/i.test(rawMsg)) {
        const missingDb = await diagnoseMissingDatabase();
        if (missingDb) throw new Error(missingDb);
      }
      throw err;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, promise);
  return promise;
}

async function runCachedRead<T>(cacheKey: string, operation: () => Promise<T>): Promise<T> {
  const cached = readCache.get(cacheKey) as CacheEntry<T> | undefined;
  if (cached) {
    const age = Date.now() - cached.fetchedAt;
    if (age < CACHE_TTL_MS) {
      // Stale-while-revalidate: return instantly (0ms) and silently refresh in background if > 15s old
      if (age > STALE_REFRESH_MS) {
        fetchUncached(cacheKey, operation).catch(() => {});
      }
      return cached.data;
    }
  }
  return fetchUncached(cacheKey, operation);
}

const COLLECTIONS = {
  profile: "profile",
  site: "site",
  socials: "socials",
  skillGroups: "skillGroups",
  skills: "skills",
  experiences: "experiences",
  educations: "educations",
  projects: "projects",
  testimonials: "testimonials",
  blogPosts: "blogPosts",
  messages: "messages",
  admins: "admins",
} as const;

type BaseDoc = {
  id: string;
  createdAt: number;
  updatedAt: number;
};

type PublishedDoc = BaseDoc & {
  isPublished: boolean;
  order: number;
};

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function toDoc<T extends { id: string }>(snap: DocumentSnapshot | undefined): T | null {
  if (!snap || !snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    ...data,
    createdAt: data.createdAt?.toMillis?.() ?? data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt?.toMillis?.() ?? data.updatedAt ?? Date.now(),
    publishedAt: data.publishedAt?.toMillis?.() ?? data.publishedAt,
  } as unknown as T;
}

function toDocs<T extends { id: string }>(snaps: DocumentSnapshot[]): T[] {
  return snaps.map((s) => toDoc<T>(s)!).filter(Boolean);
}

function sortByOrderAndDate<T extends { order?: number; createdAt?: number }>(docs: T[]): T[] {
  return [...docs].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (b.createdAt ?? 0) - (a.createdAt ?? 0);
  });
}

async function getDocById<T extends { id: string }>(
  collectionName: string,
  id: string
): Promise<T | null> {
  return runCachedRead(`${collectionName}:doc:${id}`, async () => {
    const snap = await getDoc(doc(getDb(), collectionName, id));
    return toDoc<T>(snap);
  });
}

async function getSingleton<T extends { id: string }>(
  collectionName: string,
  docId: string = "main"
): Promise<T | null> {
  return getDocById<T>(collectionName, docId);
}

async function listPublished<T extends PublishedDoc>(
  collectionName: string,
  filters: PublicQueryFilters = {}
): Promise<T[]> {
  const key = `${collectionName}:pub:${filters.tag || ""}:${filters.limit || ""}`;
  return runCachedRead(key, async () => {
    const constraints: QueryConstraint[] = [where("isPublished", "==", true)];
    if (filters.tag) constraints.push(where("tags", "array-contains", filters.tag));
    const q = query(collection(getDb(), collectionName), ...constraints);
    const snap = await getDocs(q);
    const sorted = sortByOrderAndDate(toDocs<T>(snap.docs));
    return filters.limit ? sorted.slice(0, filters.limit) : sorted;
  });
}

async function listAll<T extends BaseDoc>(collectionName: string): Promise<T[]> {
  return runCachedRead(`${collectionName}:all`, async () => {
    const snap = await getDocs(collection(getDb(), collectionName));
    return sortByOrderAndDate(toDocs<T>(snap.docs) as Array<T & { order?: number }>);
  });
}

async function createDoc<T extends BaseDoc>(
  collectionName: string,
  data: Omit<T, "id" | "createdAt" | "updatedAt">,
  customId?: string
): Promise<string> {
  await ensureAuthReady();
  const ref = customId
    ? doc(getDb(), collectionName, customId)
    : doc(collection(getDb(), collectionName));
  const now = Timestamp.now();
  await setDoc(ref, {
    ...stripUndefined(data as Record<string, unknown>),
    createdAt: now,
    updatedAt: now,
  });
  invalidateCache(`${collectionName}:`);
  return ref.id;
}

async function updateDocById<T extends BaseDoc>(
  collectionName: string,
  id: string,
  data: Partial<Omit<T, "id" | "createdAt">>
): Promise<void> {
  await ensureAuthReady();
  await updateDoc(doc(getDb(), collectionName, id), {
    ...stripUndefined(data as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
  invalidateCache(`${collectionName}:`);
}

async function deleteDocById(collectionName: string, id: string): Promise<void> {
  await ensureAuthReady();
  await deleteDoc(doc(getDb(), collectionName, id));
  invalidateCache(`${collectionName}:`);
}

export const firestoreService = {
  clearCache: () => invalidateCache(),

  profile: {
    get: () => getSingleton<Profile>(COLLECTIONS.profile),
    set: (data: Omit<Profile, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.profile, data, "main"),
    update: (data: Partial<Omit<Profile, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.profile, "main", data),
  },

  site: {
    get: () => getSingleton<SiteSettings>(COLLECTIONS.site),
    set: (data: Omit<SiteSettings, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.site, data, "main"),
    update: (data: Partial<Omit<SiteSettings, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.site, "main", data),
  },

  socials: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Social>(COLLECTIONS.socials, filters),
    listAll: () => listAll<Social>(COLLECTIONS.socials),
    get: (id: string) => getDocById<Social>(COLLECTIONS.socials, id),
    create: (data: Omit<Social, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.socials, data),
    update: (id: string, data: Partial<Omit<Social, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.socials, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.socials, id),
    reorder: async (ids: string[]) => {
      await ensureAuthReady();
      const batch = writeBatch(getDb());
      ids.forEach((id, index) => {
        batch.update(doc(getDb(), COLLECTIONS.socials, id), {
          order: index,
          updatedAt: Timestamp.now(),
        });
      });
      await batch.commit();
      invalidateCache(`${COLLECTIONS.socials}:`);
    },
  },

  skillGroups: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<SkillGroup>(COLLECTIONS.skillGroups, filters),
    listAll: () => listAll<SkillGroup>(COLLECTIONS.skillGroups),
    get: (id: string) => getDocById<SkillGroup>(COLLECTIONS.skillGroups, id),
    create: (data: Omit<SkillGroup, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.skillGroups, data),
    update: (id: string, data: Partial<Omit<SkillGroup, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.skillGroups, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.skillGroups, id),
    reorder: async (ids: string[]) => {
      await ensureAuthReady();
      const batch = writeBatch(getDb());
      ids.forEach((id, index) => {
        batch.update(doc(getDb(), COLLECTIONS.skillGroups, id), {
          order: index,
          updatedAt: Timestamp.now(),
        });
      });
      await batch.commit();
      invalidateCache(`${COLLECTIONS.skillGroups}:`);
    },
  },

  skills: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Skill>(COLLECTIONS.skills, filters),
    listAll: () => listAll<Skill>(COLLECTIONS.skills),
    listByGroup: async (groupId: string) => {
      return runCachedRead(`${COLLECTIONS.skills}:group:${groupId}`, async () => {
        const q = query(
          collection(getDb(), COLLECTIONS.skills),
          where("groupId", "==", groupId),
          where("isPublished", "==", true)
        );
        const snap = await getDocs(q);
        return sortByOrderAndDate(toDocs<Skill>(snap.docs));
      });
    },
    get: (id: string) => getDocById<Skill>(COLLECTIONS.skills, id),
    create: (data: Omit<Skill, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.skills, data),
    update: (id: string, data: Partial<Omit<Skill, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.skills, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.skills, id),
  },

  experiences: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Experience>(COLLECTIONS.experiences, filters),
    listAll: () => listAll<Experience>(COLLECTIONS.experiences),
    get: (id: string) => getDocById<Experience>(COLLECTIONS.experiences, id),
    create: (data: Omit<Experience, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.experiences, data),
    update: (id: string, data: Partial<Omit<Experience, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.experiences, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.experiences, id),
    reorder: async (ids: string[]) => {
      await ensureAuthReady();
      const batch = writeBatch(getDb());
      ids.forEach((id, index) => {
        batch.update(doc(getDb(), COLLECTIONS.experiences, id), {
          order: index,
          updatedAt: Timestamp.now(),
        });
      });
      await batch.commit();
      invalidateCache(`${COLLECTIONS.experiences}:`);
    },
  },

  educations: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Education>(COLLECTIONS.educations, filters),
    listAll: () => listAll<Education>(COLLECTIONS.educations),
    get: (id: string) => getDocById<Education>(COLLECTIONS.educations, id),
    create: (data: Omit<Education, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.educations, data),
    update: (id: string, data: Partial<Omit<Education, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.educations, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.educations, id),
  },

  projects: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Project>(COLLECTIONS.projects, filters),
    listAll: () => listAll<Project>(COLLECTIONS.projects),
    get: (id: string) => getDocById<Project>(COLLECTIONS.projects, id),
    getBySlug: async (slug: string) => {
      return runCachedRead(`${COLLECTIONS.projects}:slug:${slug}`, async () => {
        const q = query(
          collection(getDb(), COLLECTIONS.projects),
          where("slug", "==", slug),
          where("isPublished", "==", true),
          limit(1)
        );
        const snap = await getDocs(q);
        return toDoc<Project>(snap.docs[0]);
      });
    },
    create: (data: Omit<Project, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.projects, data),
    update: (id: string, data: Partial<Omit<Project, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.projects, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.projects, id),
    reorder: async (ids: string[]) => {
      await ensureAuthReady();
      const batch = writeBatch(getDb());
      ids.forEach((id, index) => {
        batch.update(doc(getDb(), COLLECTIONS.projects, id), {
          order: index,
          updatedAt: Timestamp.now(),
        });
      });
      await batch.commit();
      invalidateCache(`${COLLECTIONS.projects}:`);
    },
  },

  testimonials: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<Testimonial>(COLLECTIONS.testimonials, filters),
    listAll: () => listAll<Testimonial>(COLLECTIONS.testimonials),
    get: (id: string) => getDocById<Testimonial>(COLLECTIONS.testimonials, id),
    create: (data: Omit<Testimonial, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.testimonials, data),
    update: (id: string, data: Partial<Omit<Testimonial, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.testimonials, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.testimonials, id),
  },

  blogPosts: {
    listPublished: (filters?: PublicQueryFilters) =>
      listPublished<BlogPost>(COLLECTIONS.blogPosts, filters),
    listAll: () => listAll<BlogPost>(COLLECTIONS.blogPosts),
    get: (id: string) => getDocById<BlogPost>(COLLECTIONS.blogPosts, id),
    getBySlug: async (slug: string) => {
      return runCachedRead(`${COLLECTIONS.blogPosts}:slug:${slug}`, async () => {
        const q = query(
          collection(getDb(), COLLECTIONS.blogPosts),
          where("slug", "==", slug),
          where("isPublished", "==", true),
          limit(1)
        );
        const snap = await getDocs(q);
        return toDoc<BlogPost>(snap.docs[0]);
      });
    },
    create: (data: Omit<BlogPost, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.blogPosts, data),
    update: (id: string, data: Partial<Omit<BlogPost, "id" | "createdAt">>) =>
      updateDocById(COLLECTIONS.blogPosts, id, data),
    delete: (id: string) => deleteDocById(COLLECTIONS.blogPosts, id),
  },

  messages: {
    listAll: async () => {
      return runCachedRead(`${COLLECTIONS.messages}:all`, async () => {
        const snap = await getDocs(collection(getDb(), COLLECTIONS.messages));
        return toDocs<Message>(snap.docs).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      });
    },
    create: async (data: Omit<Message, "id" | "createdAt" | "updatedAt" | "read" | "archived">) => {
      const ref = doc(collection(getDb(), COLLECTIONS.messages));
      const ts = serverTimestamp();
      await setDoc(ref, {
        name: data.name,
        email: data.email,
        subject: data.subject,
        body: data.body,
        read: false,
        createdAt: ts,
        updatedAt: ts,
      });
      invalidateCache(`${COLLECTIONS.messages}:`);
      return ref.id;
    },
    markRead: (id: string) => updateDocById<Message>(COLLECTIONS.messages, id, { read: true }),
    setRead: (id: string, read: boolean) =>
      updateDocById<Message>(COLLECTIONS.messages, id, { read }),
    setArchived: (id: string, archived: boolean) =>
      updateDocById<Message>(COLLECTIONS.messages, id, { archived }),
    delete: (id: string) => deleteDocById(COLLECTIONS.messages, id),
  },

  admins: {
    get: async (uid: string) => {
      await ensureAuthReady();
      const snap = await getDoc(doc(getDb(), COLLECTIONS.admins, uid));
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        uid: snap.id,
        ...data,
        createdAt: data.createdAt?.toMillis?.() ?? data.createdAt,
      } as unknown as AdminUser;
    },
    list: async () => {
      await ensureAuthReady();
      const snap = await getDocs(collection(getDb(), COLLECTIONS.admins));
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            ...data,
            createdAt: data.createdAt?.toMillis?.() ?? data.createdAt,
          } as unknown as AdminUser;
        })
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    },
    add: (data: Omit<AdminUser, "id" | "createdAt" | "updatedAt">) =>
      createDoc(COLLECTIONS.admins, data, data.uid),
    remove: (uid: string) => deleteDocById(COLLECTIONS.admins, uid),
    isAdmin: async (uid: string) => {
      await ensureAuthReady();
      const snap = await getDoc(doc(getDb(), COLLECTIONS.admins, uid));
      return snap.exists();
    },
  },

  seedInitialData: async (): Promise<{ written: number }> => {
    await ensureAuthReady();
    const db = getDb();
    const now = Timestamp.now();
    const batch = writeBatch(db);
    let written = 0;

    const { id: _pId, createdAt: _pC, updatedAt: _pU, ...profileFields } = FALLBACK_PROFILE;
    batch.set(doc(db, COLLECTIONS.profile, "main"), {
      ...stripUndefined(profileFields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    written++;

    const { id: _sId, createdAt: _sC, updatedAt: _sU, ...siteFields } = FALLBACK_SITE_SETTINGS;
    batch.set(doc(db, COLLECTIONS.site, "main"), {
      ...stripUndefined(siteFields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    written++;

    for (const social of FALLBACK_SOCIALS) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = social;
      batch.set(doc(db, COLLECTIONS.socials, id), {
        ...stripUndefined(fields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      written++;
    }

    for (const group of FALLBACK_SKILLS_BY_GROUP) {
      const { id, skills, createdAt: _c, updatedAt: _u, ...groupFields } = group;
      batch.set(doc(db, COLLECTIONS.skillGroups, id), {
        ...stripUndefined(groupFields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      written++;

      for (const skill of skills) {
        const { id: skillId, createdAt: _sc, updatedAt: _su, ...skillFields } = skill;
        batch.set(doc(db, COLLECTIONS.skills, skillId), {
          ...stripUndefined(skillFields as Record<string, unknown>),
          createdAt: now,
          updatedAt: now,
        });
        written++;
      }
    }

    for (const exp of FALLBACK_EXPERIENCES) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = exp;
      batch.set(doc(db, COLLECTIONS.experiences, id), {
        ...stripUndefined(fields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      written++;
    }

    for (const edu of FALLBACK_EDUCATIONS) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = edu;
      batch.set(doc(db, COLLECTIONS.educations, id), {
        ...stripUndefined(fields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      written++;
    }

    for (const proj of FALLBACK_PROJECTS) {
      const { id, createdAt: _c, updatedAt: _u, ...fields } = proj;
      batch.set(doc(db, COLLECTIONS.projects, id), {
        ...stripUndefined(fields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      written++;
    }

    const currentUser = getFirebaseAuth().currentUser;
    if (currentUser?.uid) {
      const existingAdmin = await getDoc(doc(db, COLLECTIONS.admins, currentUser.uid));
      if (!existingAdmin.exists()) {
        batch.set(doc(db, COLLECTIONS.admins, currentUser.uid), {
          uid: currentUser.uid,
          email: currentUser.email || FALLBACK_PROFILE.email,
          displayName: currentUser.displayName || FALLBACK_PROFILE.name,
          role: "admin",
          createdAt: now,
        });
        written++;
      }
    }

    await batch.commit();
    invalidateCache();
    return { written };
  },
};
