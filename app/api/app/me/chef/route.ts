import { one } from "@/lib/db";
import { isOwnPhoto } from "@/lib/media";
import { OWN_CHEF, ensureChef } from "../../_lib/chef";
import { fail, json, readBody, requireUser, route, text } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CURRENCIES = new Set(["EUR", "USD", "GBP", "NGN", "KES", "GHS", "ZAR", "AUD", "CAD", "INR"]);

/** Text fields a chef may change, with their longest length. */
const TEXT: Record<string, number> = {
  role: 80, bio: 2000, hook: 200, city: 80, cuisines: 300, goal_label: 120, tip_reward: 300,
  instagram_url: 300, tiktok_url: 300, youtube_url: 300, hire_event_types: 300, hire_rate: 120, hire_bio: 2000,
};

// The signed-in chef's own row. { chef: null } when there is none yet.
export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const chef = await one(`select ${OWN_CHEF} from chefs c where c.id = $1`, [user.id]);
  return json({ chef: chef ?? null });
});

// Makes the chef row if it is missing ({ slug?, name?, city? }). Returns the handle.
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  return json({ slug: await ensureChef(user, body) });
});

/**
 * Saves profile changes. Only the fields below can be changed here. Counters,
 * verified, the Stripe account and the handle are set by the server alone.
 */
export const PATCH = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);

  const set: Record<string, unknown> = {};
  for (const [field, max] of Object.entries(TEXT)) {
    if (!(field in body)) continue;
    const value = text(body[field], max);
    if (value === undefined) return fail("Some of that is too long. Shorten it and try again.");
    set[field] = value;
  }
  if (typeof set.role === "string" && set.role.toLowerCase() === "deleted") return fail("Choose another role.");

  if ("name" in body && body.name !== null) {
    const name = text(body.name, 80);
    if (name === undefined || (name && /[<>]/.test(name))) return fail("Use a plain name of 80 characters or fewer.");
    if (name) set.name = name;
  }
  if ("goal_target" in body) {
    const n = body.goal_target;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 10_000_000) return fail("That goal is not valid.");
    set.goal_target = n;
  }
  if ("available_for_hire" in body) {
    if (typeof body.available_for_hire !== "boolean") return fail("Please check your request.");
    set.available_for_hire = body.available_for_hire;
  }
  if ("currency" in body) {
    if (typeof body.currency !== "string" || !CURRENCIES.has(body.currency)) return fail("That currency is not supported.");
    set.currency = body.currency;
  }
  for (const field of ["image_url", "cover_url"] as const) {
    if (!(field in body)) continue;
    const url = body[field];
    if (url !== null && !isOwnPhoto(url, user.id)) return fail("Upload the photo again and try once more.");
    set[field] = url;
  }

  const fields = Object.keys(set);
  if (fields.length === 0) return json({ ok: true });
  const assignments = fields.map((f, i) => `${f} = $${i + 2}`).join(", ");
  const row = await one(
    `update chefs set ${assignments}, updated_at = now() where id = $1 and deleted_at is null returning id`,
    [user.id, ...fields.map((f) => set[f])],
  );
  if (!row) return fail("Finish creating your page first.", 404);
  return json({ ok: true });
});
