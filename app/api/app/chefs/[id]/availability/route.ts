import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, fail, isDay, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Days a chef is blocked or booked between ?from= and ?to= (YYYY-MM-DD).
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  const search = new URL(request.url).searchParams;
  const from = search.get("from");
  const to = search.get("to");
  if (!isUuid(params.id) || !isDay(from) || !isDay(to)) return fail("Check the dates.");
  if (Date.parse(to) - Date.parse(from) > 400 * 86_400_000 || to < from) return fail("Check the dates.");
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ days: [] });
  const days = await many(
    `select chef_id, day::text as day, reason, note from chef_availability
      where chef_id = $1 and day between $2::date and $3::date order by day`,
    [params.id, from, to],
  );
  return json({ days });
});
