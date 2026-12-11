import { one, query } from "@/lib/db";
import { fail, isDay, json, readBody, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef blocks ({ day, blocked: true }) or frees ({ blocked: false }) one date.
export const PUT = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  if (!isDay(body.day) || typeof body.blocked !== "boolean") return fail("Please check your request.");
  if (body.blocked) {
    const row = await one(
      `insert into chef_availability (chef_id, day, reason)
       select id, $2::date, 'blocked' from chefs where id = $1 and deleted_at is null
       on conflict (chef_id, day) do update set reason = 'blocked' returning chef_id`,
      [user.id, body.day],
    );
    if (!row) return fail("Finish creating your page first.", 404);
  } else {
    await query("delete from chef_availability where chef_id = $1 and day = $2::date", [user.id, body.day]);
  }
  return json({ ok: true });
});
