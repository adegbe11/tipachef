import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef's extras that are switched on, newest first.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ extras: [] });
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ extras: [] });
  const extras = await many(
    `select id, chef_id, title, description, price_cents, emoji, tag, image_url, active, created_at
       from extras where chef_id = $1 and active = true order by created_at desc limit 100`,
    [params.id],
  );
  return json({ extras });
});
