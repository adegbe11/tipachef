import { one } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Review count, rating, followers and tips for a chef page.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ stats: null });
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ stats: null });
  const stats = await one(
    `select chef_id, slug, review_count::int as review_count, rating_avg::float8 as rating_avg,
            follower_count::int as follower_count, tip_count::int as tip_count
       from chef_public_stats where chef_id = $1`,
    [params.id],
  );
  return json({ stats: stats ?? null });
});
