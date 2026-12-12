import { many } from "@/lib/db";
import { json, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The signed-in chef's booking requests, newest first.
export const GET = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const inquiries = await many(
    `select id, chef_id, name, email, event_type, event_date, guest_count, message, status, created_at,
            quote_cents, quote_currency, quote_note, paid_cents, paid_at, refunded_at, blocked
       from hire_inquiries where chef_id = $1 order by created_at desc limit 500`,
    [user.id],
  );
  return json({ inquiries });
});
