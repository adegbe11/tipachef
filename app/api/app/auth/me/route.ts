import { one } from "@/lib/db";
import { appAccount } from "../../_lib/chef";
import { json, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Who this Bearer token belongs to. 401 means the app should sign out.
export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const chef = await one<{ slug: string | null }>("select slug from chefs where id = $1", [user.id]);
  return json({ user: appAccount(user, chef?.slug ?? null) });
});
