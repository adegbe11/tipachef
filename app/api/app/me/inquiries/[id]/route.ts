import { one } from "@/lib/db";
import { fail, isUuid, json, readBody, requireUser, route } from "../../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = new Set(["new", "contacted", "booked", "closed"]);

// A chef moves one of their booking requests along. Status is the only thing
// a chef can change: quotes and payments are written by the server.
export const PATCH = route(async (request: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  if (!isUuid(params.id) || typeof body.status !== "string" || !STATUSES.has(body.status)) {
    return fail("Please check your request.");
  }
  const row = await one(
    "update hire_inquiries set status = $3 where id = $1 and chef_id = $2 returning id",
    [params.id, user.id, body.status],
  );
  if (!row) return fail("Request not found.", 404);
  return json({ ok: true });
});
