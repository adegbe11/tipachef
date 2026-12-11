import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Published reviews of a chef, newest first. Reviews are written only through /api/reviews.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ reviews: [] });
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ reviews: [] });
  const reviews = await many(
    `select id, chef_id, author_name, rating, body, is_published, created_at
       from reviews where chef_id = $1 and is_published = true order by created_at desc limit 50`,
    [params.id],
  );
  return json({ reviews });
});
