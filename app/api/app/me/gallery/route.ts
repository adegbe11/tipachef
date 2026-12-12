import { one } from "@/lib/db";
import { isOwnPhoto } from "@/lib/media";
import { fail, json, readBody, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PHOTOS = 60;

// Adds a photo the chef has just uploaded (POST /api/photos/upload-url) to their gallery.
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  if (!isOwnPhoto(body.url, user.id)) return fail("Upload the photo again and try once more.");
  const position = body.position ?? 0;
  if (typeof position !== "number" || !Number.isInteger(position) || position < 0 || position > 1000) {
    return fail("Please check your request.");
  }
  const count = await one<{ n: number }>("select count(*)::int as n from chef_photos where chef_id = $1", [user.id]);
  if ((count?.n ?? 0) >= MAX_PHOTOS) return fail(`You can have up to ${MAX_PHOTOS} photos. Remove one first.`);
  const row = await one<{ id: string }>(
    `insert into chef_photos (chef_id, url, position)
     select id, $2, $3 from chefs where id = $1 and deleted_at is null returning id`,
    [user.id, body.url, position],
  );
  if (!row) return fail("Finish creating your page first.", 404);
  return json({ id: row.id });
});
