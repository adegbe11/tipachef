import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, intParam, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef's tips, newest first. The chef sees all of theirs; anyone else
// sees only tips that came with a message, as before.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ tips: [] });
  const limit = intParam(new URL(request.url).searchParams.get("limit"), 25, 1, 200);
  const viewer = await appUser(request);
  const own = viewer?.id === params.id;
  if (!own && !(await chefVisible(params.id))) return json({ tips: [] });
  const tips = await many(
    `select id, chef_id, amount_cents, currency, message, created_at,
            case when is_anonymous then 'Anonymous' else coalesce(tipper_name, 'Anonymous') end as tipper_name
       from tips where chef_id = $1 ${own ? "" : "and message is not null"}
      order by created_at desc limit $2`,
    [params.id, limit],
  );
  return json({ tips });
});
