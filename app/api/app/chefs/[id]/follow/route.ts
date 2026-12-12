import { one, query } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { fail, isUuid, json, readBody, requireUser, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

// Does the signed-in person follow this chef?
export const GET = route(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isUuid(params.id)) return json({ following: false });
  const row = await one("select 1 from follows where follower_id = $1 and chef_id = $2", [user.id, params.id]);
  return json({ following: Boolean(row) });
});

// Follow ({ follow: true }) or unfollow ({ follow: false }). Only ever for the signed-in person.
export const PUT = route(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  if (!isUuid(params.id) || typeof body.follow !== "boolean") return fail("Please check your request.");
  if (body.follow) {
    if (!(await chefVisible(params.id))) return fail("Chef not found.", 404);
    await query("insert into follows (follower_id, chef_id) values ($1, $2) on conflict do nothing", [user.id, params.id]);
  } else {
    await query("delete from follows where follower_id = $1 and chef_id = $2", [user.id, params.id]);
  }
  return json({ following: body.follow });
});
