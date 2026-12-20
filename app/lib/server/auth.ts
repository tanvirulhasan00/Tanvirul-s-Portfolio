import { SignJWT, jwtVerify, createRemoteJWKSet, type JWTPayload } from "jose";
import { getAdminAuth, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import { getFirebaseProjectId } from "~/lib/server/firestore-rest";

const SESSION_COOKIE_NAME = "__session";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 60 * 60 * 24 * 14, // 2 weeks
  path: "/",
};

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

let warnedMissingSessionSecret = false;

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    const projectId = getFirebaseProjectId() || "portfoliodb-310a7";
    if (process.env.NODE_ENV === "production") {
      if (!warnedMissingSessionSecret) {
        warnedMissingSessionSecret = true;
        console.warn(
          "[auth] SESSION_SECRET is not set in environment variables; using deterministic fallback. Set SESSION_SECRET in Vercel Project Settings for production security."
        );
      }
      const deploymentHint =
        process.env.VERCEL_PROJECT_ID || process.env.FIREBASE_ADMIN_PROJECT_ID || "tanviruldb";
      return new TextEncoder().encode(`fallback-session-secret-${projectId}-${deploymentHint}`);
    }
    return new TextEncoder().encode(`dev-session-secret-${projectId}-local-only`);
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload extends JWTPayload {
  uid: string;
  email: string;
  role: "admin" | "editor";
  iat?: number;
  exp?: number;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  // Prefer Admin SDK when a real service account key is configured
  if (hasValidAdminCredentials()) {
    try {
      const adminAuth = await getAdminAuth();
      const decoded = await adminAuth.verifyIdToken(idToken);
      return { uid: decoded.uid, email: decoded.email || "" };
    } catch {
      return null;
    }
  }

  // Spark-free fallback: verify Firebase ID token cryptographically against Google's official JWKS
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    if (!payload.sub || typeof payload.sub !== "string") return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
    };
  } catch {
    return null;
  }
}

export async function createSessionCookie(payload: SessionPayload): Promise<string> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSecret());
  return token;
}

export async function verifySessionCookie(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSessionFromCookie(request: Request): Promise<SessionPayload | null> {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;

  const cookies = Object.fromEntries(
    cookieHeader.split("; ").map((c) => {
      const [key, ...rest] = c.split("=");
      return [key.trim(), rest.join("=")];
    })
  );

  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  return verifySessionCookie(token);
}

export function isSecureRequest(request?: Request): boolean {
  if (!request) return process.env.NODE_ENV === "production";
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

export async function setSessionCookie(
  headers: Headers,
  token: string,
  request?: Request
): Promise<void> {
  const secure = isSecureRequest(request);
  const cookie = `${SESSION_COOKIE_NAME}=${token}; HttpOnly; ${
    secure ? "Secure; " : ""
  }SameSite=${COOKIE_OPTIONS.sameSite}; Max-Age=${COOKIE_OPTIONS.maxAge}; Path=${COOKIE_OPTIONS.path}`;
  headers.append("Set-Cookie", cookie);
}

export async function clearSessionCookie(
  headers: Headers,
  request?: Request
): Promise<void> {
  const secure = isSecureRequest(request);
  const cookie = `${SESSION_COOKIE_NAME}=; HttpOnly; ${
    secure ? "Secure; " : ""
  }SameSite=${COOKIE_OPTIONS.sameSite}; Max-Age=0; Path=${COOKIE_OPTIONS.path}`;
  headers.append("Set-Cookie", cookie);
}

export async function verifyIdTokenAndCreateSession(
  idToken: string,
  role: "admin" | "editor" = "admin"
): Promise<{ token: string; payload: SessionPayload } | null> {
  const decoded = await verifyFirebaseIdToken(idToken);
  if (!decoded) return null;

  const payload: SessionPayload = {
    uid: decoded.uid,
    email: decoded.email,
    role,
  };
  const token = await createSessionCookie(payload);
  return { token, payload };
}
