import { one } from "@/lib/db";
import { fail, json, readBody, requireUser, route, text } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef posts an update or a recipe.
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);

  const title = text(body.title, 160);
  if (!title) return fail("Give it a title of 160 characters or fewer.");
  const content = text(body.body ?? null, 10_000);
  if (content === undefined) return fail("That post is too long.");
  const postType = body.postType ?? "update";
  if (postType !== "update" && postType !== "recipe") return fail("Please check your request.");
  const isPublic = body.isPublic ?? true;
  if (typeof isPublic !== "boolean") return fail("Please check your request.");

  const row = await one<{ id: string }>(
    `insert into posts (chef_id, title, body, post_type, is_public)
     select id, $2, $3, $4, $5 from chefs where id = $1 and deleted_at is null returning id`,
    [user.id, title, content, postType, isPublic],
  );
  if (!row) return fail("Finish creating your page first.", 404);
  return json({ id: row.id });
});
