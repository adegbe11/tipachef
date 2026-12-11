import { one } from "@/lib/db";
import { fail, json, readBody, requireUser, route, text } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef adds an extra (a recipe card, a class, anything diners can buy).
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);

  const title = text(body.title, 120);
  if (!title) return fail("Give it a title.");
  const description = text(body.description ?? null, 1000);
  if (description === undefined) return fail("That description is too long.");
  const price = body.priceCents;
  if (typeof price !== "number" || !Number.isInteger(price) || price < 0 || price > 10_000_000) {
    return fail("That price is not valid.");
  }
  const emoji = text(body.emoji ?? null, 16) || "🍽️";
  const tag = text(body.tag ?? null, 40);
  if (tag === undefined) return fail("That tag is too long.");

  const row = await one<{ id: string }>(
    `insert into extras (chef_id, title, description, price_cents, emoji, tag, active)
     select id, $2, $3, $4, $5, $6, true from chefs where id = $1 and deleted_at is null returning id`,
    [user.id, title, description, price, emoji, tag],
  );
  if (!row) return fail("Finish creating your page first.", 404);
  return json({ id: row.id });
});
