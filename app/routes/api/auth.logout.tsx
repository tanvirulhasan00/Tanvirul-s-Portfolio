import { redirect, type ActionFunctionArgs } from "react-router";
import { clearSessionCookie } from "~/lib/server/auth";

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

  return redirect("/admin/login", { headers });
}
