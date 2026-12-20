import type { App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";

let adminApp: App | null = null;
let adminAuth: Auth | null = null;
let adminDb: Firestore | null = null;

export function hasValidAdminCredentials(): boolean {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  return Boolean(
    projectId &&
      clientEmail &&
      privateKey &&
      privateKey.includes("BEGIN PRIVATE KEY") &&
      privateKey.length > 500
  );
}

export async function getAdminApp(): Promise<App> {
  if (!adminApp) {
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    if (getApps().length > 0) {
      adminApp = getApps()[0];
    } else {
      const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

      if (!projectId || !clientEmail || !privateKey || privateKey.length <= 500) {
        throw new Error(
          "Firebase Admin SDK service account key not configured. Add a valid FIREBASE_ADMIN_PRIVATE_KEY or rely on Spark-free Firestore REST mode."
        );
      }

      adminApp = initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
  }
  return adminApp;
}

export async function getAdminAuth(): Promise<Auth> {
  if (!adminAuth) {
    const [{ getAuth }, app] = await Promise.all([
      import("firebase-admin/auth"),
      getAdminApp(),
    ]);
    adminAuth = getAuth(app);
  }
  return adminAuth;
}

export async function getAdminDb(): Promise<Firestore> {
  if (!adminDb) {
    const databaseId =
      process.env.VITE_FIREBASE_DATABASE_ID ||
      import.meta.env?.VITE_FIREBASE_DATABASE_ID ||
      "tanviruldb";
    const [{ getFirestore }, app] = await Promise.all([
      import("firebase-admin/firestore"),
      getAdminApp(),
    ]);
    adminDb = getFirestore(app, databaseId);
  }
  return adminDb;
}
