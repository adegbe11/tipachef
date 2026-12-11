import { many } from "@/lib/db";
import { json, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The signed-in chef's message threads, latest first.
export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const threads = await many(
    `select inquiry_id, chef_id, diner_name, event_type, status, message_count::int as message_count,
            unread_count::int as unread_count, last_at, last_body
       from chef_threads where chef_id = $1 order by last_at desc nulls last limit 500`,
    [user.id],
  );
  return json({ threads });
});
