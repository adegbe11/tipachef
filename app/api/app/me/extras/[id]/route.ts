import { one } from "@/lib/db";
import { fail, isUuid, json, readBody, requireUser, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef switches one of their extras on or off ({ active }).
export const PATCH = route(async (request: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  if (!isUuid(params.id) || typeof body.active !== "boolean") return fail("Please check your request.");
  const row = await one("update extras set active = $3 where id = $1 and chef_id = $2 returning id", [params.id, user.id, body.active]);
  if (!row) return fail("Extra not found.", 404);
  return json({ ok: true });
});
