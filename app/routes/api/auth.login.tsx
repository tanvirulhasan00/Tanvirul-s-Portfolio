import { type ActionFunctionArgs } from "react-router";
import { getAdminDb, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import { restGetDoc } from "~/lib/server/firestore-rest";
import { type AdminUser } from "~/types";
import {
  verifyFirebaseIdToken,
  createSessionCookie,
  setSessionCookie,
} from "~/lib/server/auth";

const BOOTSTRAP_ADMIN_UID =
  process.env.ADMIN_UID?.trim() || "0iQU5d51WMbNUz29wXLUUDDSdig2";

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const { idToken } = await request.json();

    if (!idToken || typeof idToken !== "string") {
      return Response.json({ error: "ID token required" }, { status: 400 });
    }

    // Verify Firebase Auth ID token (Admin SDK or Spark-free Google JWKS)
    const decodedToken = await verifyFirebaseIdToken(idToken);
    if (!decodedToken) {
      return Response.json({ error: "Invalid or expired Firebase ID token" }, { status: 401 });
    }

    const { uid, email } = decodedToken;

    // Check if user is allowlisted in Firestore `admins/{uid}` (or matches primary owner UID)
    let adminUser: Partial<AdminUser> | null = null;
    if (hasValidAdminCredentials()) {
      const db = await getAdminDb();
      const adminDoc = await db.collection("admins").doc(uid).get();
      if (adminDoc.exists) {
        adminUser = adminDoc.data() as AdminUser;
      }
    } else {
      adminUser = await restGetDoc<AdminUser & { id: string }>("admins", uid, idToken);
    }

    if (!adminUser && uid === BOOTSTRAP_ADMIN_UID) {
      adminUser = { uid, email, role: "admin" };
    }

    if (!adminUser) {
      return Response.json(
        { error: "Unauthorized: Your UID is not in the Firestore admins allowlist." },
        { status: 403 }
      );
    }

    const role: "admin" | "editor" = adminUser.role === "editor" ? "editor" : "admin";
    const token = await createSessionCookie({ uid, email, role });

    const headers = new Headers();
    await setSessionCookie(headers, token, request);

    return Response.json({ success: true, role }, { headers });
  } catch (error) {
    console.error("Login error:", error);
    return Response.json({ error: "Authentication failed" }, { status: 401 });
  }
}
