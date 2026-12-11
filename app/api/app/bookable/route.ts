import { many } from "@/lib/db";
import { LIVE, PUBLIC_CHEF } from "../_lib/chef";
import { intParam, json, route } from "../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Chefs who take bookings and have a photo, newest first, for the diner home.
export const GET = route(async (request: Request) => {
  const limit = intParam(new URL(request.url).searchParams.get("limit"), 12, 1, 40);
  const chefs = await many(
    `select ${PUBLIC_CHEF} from chefs c
      where ${LIVE} and c.available_for_hire = true and c.image_url is not null
      order by c.created_at desc limit $1`,
    [limit],
  );
  return json({ chefs });
});
