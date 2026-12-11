import { query } from "@/lib/db";
import { fail, isUuid, json, requireUser, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef deletes one of their own posts.
export const DELETE = route(async (request: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isUuid(params.id)) return fail("Please check your request.");
  await query("delete from posts where id = $1 and chef_id = $2", [params.id, user.id]);
  return json({ ok: true });
});
