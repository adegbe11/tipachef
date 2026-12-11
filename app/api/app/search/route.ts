import { many } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";
import { LIVE, PUBLIC_CHEF } from "../_lib/chef";
import { fail, json, route } from "../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Plain words only, at most 60 characters. */
const clean = (s: string) => s.replace(/[,()*%\\:."]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
/** Matches the words anywhere, with % and _ taken literally. */
const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Chef search for diners.
 *   ?q=        name, venue (bio), cuisine or city
 *   ?hire=1    only chefs who take bookings
 *   ?listable=1  only chefs with a photo and something to cook
 *   ?cuisine=  repeatable
 *   ?event=    repeatable
 */
export const GET = route(async (request: Request) => {
  if (!allow(`app-search:${clientIp(request)}`, 120, 60 * 1000)) return fail("Too many requests. Please wait a minute.", 429);
  const search = new URL(request.url).searchParams;
  const params: unknown[] = [];
  const where = [LIVE];
  const add = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  const term = clean(search.get("q") ?? "");
  if (term) {
    // City is stored as a slug ("cape-town"), so "Cape Town" is matched in both forms.
    const p = add(like(term));
    const s = add(like(term.toLowerCase().replace(/\s+/g, "-")));
    where.push(`(c.name ilike ${p} or c.bio ilike ${p} or c.cuisines ilike ${p} or c.city ilike ${p} or c.city ilike ${s})`);
  }
  if (search.get("listable") === "1") {
    where.push("c.image_url is not null and (c.cuisines is not null or c.available_for_hire = true)");
  }
  if (search.get("hire") === "1") where.push("c.available_for_hire = true");
  for (const cuisine of search.getAll("cuisine").slice(0, 10).map(clean).filter(Boolean)) {
    where.push(`c.cuisines ilike ${add(like(cuisine))}`);
  }
  for (const event of search.getAll("event").slice(0, 10).map(clean).filter(Boolean)) {
    where.push(`c.hire_event_types ilike ${add(like(event))}`);
  }

  const chefs = await many(
    `select ${PUBLIC_CHEF} from chefs c where ${where.map((w) => `(${w})`).join(" and ")}
      order by c.goal_current desc nulls last, c.created_at desc limit 40`,
    params,
  );
  return json({ chefs });
});
