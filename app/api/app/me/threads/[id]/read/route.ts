import { query } from "@/lib/db";
import { fail, isUuid, json, requireUser, route } from "../../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Marks the diner's messages in one of the signed-in chef's threads as read.
export const POST = route(async (request: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isUuid(params.id)) return fail("Please check your request.");
  await query(
    "update messages set read_at = now() where inquiry_id = $1 and chef_id = $2 and sender = 'diner' and read_at is null",
    [params.id, user.id],
  );
  return json({ ok: true });
});
