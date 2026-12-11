import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef's public posts and recipes, newest first.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ posts: [] });
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ posts: [] });
  const posts = await many(
    `select id, chef_id, title, body, post_type, ingredients, prep_time, cook_time, servings, image_url, is_public, created_at
       from posts where chef_id = $1 and is_public = true order by created_at desc limit 20`,
    [params.id],
  );
  return json({ posts });
});
