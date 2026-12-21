import { redirect, type ActionFunctionArgs } from "react-router";
import { clearSessionCookie } from "~/lib/server/auth";
import { ADMIN_LOGIN_PATH } from "~/lib/admin-path";

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const headers = new Headers();
  await clearSessionCookie(headers, request);

  const accept = request.headers.get("Accept") || "";
  if (accept.includes("application/json")) {
    return Response.json({ success: true }, { headers });
  }

  return redirect(ADMIN_LOGIN_PATH, { headers });
}
