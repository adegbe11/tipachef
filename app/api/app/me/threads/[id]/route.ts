import { many } from "@/lib/db";
import { fail, isUuid, json, requireUser, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The messages in one of the signed-in chef's threads, oldest first.
// Sending goes through /api/messages, which also emails the diner.
export const GET = route(async (request: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isUuid(params.id)) return fail("Please check your request.");
  const messages = await many(
    `select id, inquiry_id, chef_id, sender, body, read_at, created_at
       from messages where inquiry_id = $1 and chef_id = $2 order by created_at limit 1000`,
    [params.id, user.id],
  );
  return json({ messages });
});
