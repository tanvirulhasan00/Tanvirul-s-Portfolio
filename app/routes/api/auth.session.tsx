import { type LoaderFunctionArgs } from "react-router";
import { getSessionFromCookie } from "~/lib/server/auth";
import { getAdminDb, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import { type AdminUser } from "~/types";

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await getSessionFromCookie(request);

  if (!session) {
    return Response.json({ authenticated: false, user: null });
  }

  if (hasValidAdminCredentials()) {
    const db = await getAdminDb();
    const adminDoc = await db.collection("admins").doc(session.uid).get();
    if (!adminDoc.exists) {
      return Response.json({ authenticated: false, user: null });
    }
    const adminUser = adminDoc.data() as AdminUser;
    return Response.json({
      authenticated: true,
      user: {
        uid: session.uid,
        email: session.email,
        role: adminUser.role,
        displayName: adminUser.displayName,
        photoURL: adminUser.photoURL,
      },
    });
  }

  return Response.json({
    authenticated: true,
    user: {
      uid: session.uid,
      email: session.email,
      role: session.role,
    },
  });
}
