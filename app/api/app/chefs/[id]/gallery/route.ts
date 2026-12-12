import { many } from "@/lib/db";
import { chefVisible } from "../../../_lib/chef";
import { appUser, isUuid, json, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A chef's gallery photos in order.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  if (!isUuid(params.id)) return json({ photos: [] });
  const viewer = await appUser(request);
  if (!(await chefVisible(params.id, viewer?.id))) return json({ photos: [] });
  const photos = await many(
    "select id, chef_id, url, position from chef_photos where chef_id = $1 order by position, created_at limit 100",
    [params.id],
  );
  return json({ photos });
});
