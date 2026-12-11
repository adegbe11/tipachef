import { one } from "@/lib/db";
import { LIVE, PUBLIC_CHEF, normaliseHandle } from "../_lib/chef";
import { appUser, json, route } from "../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One chef by handle, for the public page. A chef can always see their own.
export const GET = route(async (request: Request) => {
  const slug = normaliseHandle(new URL(request.url).searchParams.get("slug") ?? "").slice(0, 50);
  if (!slug) return json({ chef: null });
  const viewer = await appUser(request);
  const chef = await one(
    `select ${PUBLIC_CHEF} from chefs c where c.slug = $1 and ((${LIVE}) or c.id = $2)`,
    [slug, viewer?.id ?? null],
  );
  return json({ chef: chef ?? null });
});
