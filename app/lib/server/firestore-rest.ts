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

const REST_TIMEOUT_MS = 5000;

export function getFirebaseProjectId(): string | null {
  return (
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    import.meta.env?.VITE_FIREBASE_PROJECT_ID ||
    "portfoliodb-310a7"
  );
}

export function getFirebaseDatabaseId(): string {
  return (
    process.env.VITE_FIREBASE_DATABASE_ID ||
    import.meta.env?.VITE_FIREBASE_DATABASE_ID ||
    "tanviruldb"
  );
}

function getBaseUrl(): string | null {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  const databaseId = getFirebaseDatabaseId();
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents`;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return val.doubleValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("timestampValue" in val) return Date.parse(val.timestampValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map((v) => decodeValue(v));
  }
  if ("mapValue" in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeDoc<T extends { id: string }>(doc: FirestoreDocument | undefined): T | null {
  if (!doc || !doc.name || !doc.fields) return null;
  const id = doc.name.split("/").pop() || "";
  const out: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(doc.fields)) {
    out[k] = decodeValue(v);
  }
  out.createdAt = typeof out.createdAt === "number" ? out.createdAt : Date.now();
  out.updatedAt = typeof out.updatedAt === "number" ? out.updatedAt : Date.now();
  return out as unknown as T;
}

async function fetchJson(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function restGetDoc<T extends { id: string }>(
  collectionName: string,
  docId: string,
  bearerToken?: string
): Promise<T | null> {
  const base = getBaseUrl();
  if (!base) return null;
  const headers: Record<string, string> = {};
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
  const res = await fetchJson(`${base}/${collectionName}/${encodeURIComponent(docId)}`, { headers });
  if (!res.ok) return null;
  return decodeDoc<T>(res.data);
}

export async function restQueryPublished<T extends { id: string; order?: number; createdAt?: number }>(
  collectionName: string,
  options?: { limit?: number; slug?: string }
): Promise<T[]> {
  const base = getBaseUrl();
  if (!base) return [];

  const filters: any[] = [
    {
      fieldFilter: {
        field: { fieldPath: "isPublished" },
        op: "EQUAL",
        value: { booleanValue: true },
      },
    },
  ];

  if (options?.slug) {
    filters.push({
      fieldFilter: {
        field: { fieldPath: "slug" },
        op: "EQUAL",
        value: { stringValue: options.slug },
      },
    });
  }

  const structuredQuery: any = {
    from: [{ collectionId: collectionName }],
    where:
      filters.length === 1
        ? filters[0]
        : { compositeFilter: { op: "AND", filters } },
  };
  if (options?.limit) {
    structuredQuery.limit = options.limit;
  }

  const res = await fetchJson(`${base}:runQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok || !Array.isArray(res.data)) {
    throw new Error(
      `Firestore REST query failed for ${collectionName} (${res.status}): ${res.data?.error?.message || "unknown error"}`
    );
  }

  const docs = res.data
    .map((entry: any) => decodeDoc<T>(entry.document))
    .filter((d: T | null): d is T => d !== null);

  return docs.sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (b.createdAt ?? 0) - (a.createdAt ?? 0);
  });
}

export async function restCreateContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  body: string;
}): Promise<string> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error("Firebase project ID not configured.");
  }

  // Use commit API with server-side REQUEST_TIME transforms so Firestore security rules
  // checking `createdAt == request.time && updatedAt == request.time` succeed on Spark plan!
  const docId = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const databaseId = getFirebaseDatabaseId();
  const docPath = `projects/${projectId}/databases/${databaseId}/documents/messages/${docId}`;
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${encodeURIComponent(databaseId)}/documents:commit`;

  const res = await fetchJson(commitUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docPath,
            fields: {
              name: { stringValue: input.name },
              email: { stringValue: input.email },
              subject: { stringValue: input.subject },
              body: { stringValue: input.body },
              read: { booleanValue: false },
            },
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" },
            { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(res.data?.error?.message || `Firestore REST write failed (${res.status})`);
  }

  return docId;
}

export type {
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
};
