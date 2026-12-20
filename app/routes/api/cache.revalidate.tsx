import { type ActionFunctionArgs } from "react-router";
import { getSessionFromCookie } from "~/lib/server/auth";
import { invalidatePublicServerCache } from "~/lib/server/public-data";

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const session = await getSessionFromCookie(request);
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  invalidatePublicServerCache();
  return Response.json({ revalidated: true });
}
