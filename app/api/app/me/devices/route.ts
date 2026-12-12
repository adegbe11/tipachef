import { query } from "@/lib/db";
import { fail, json, readBody, requireUser, route } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLATFORMS = new Set(["ios", "android", "web"]);

// Registers this phone's push token for the signed-in person. A phone that
// changes account moves its token to the new one.
export const POST = route(async (request: Request) => {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const body = await readBody(request);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < 10 || token.length > 256 || !/^[\x21-\x7e]+$/.test(token) || !PLATFORMS.has(String(body.platform))) {
    return fail("Please check your request.");
  }
  await query(
    `insert into device_tokens (user_id, token, platform) values ($1, $2, $3)
     on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform`,
    [user.id, token, body.platform],
  );
  return json({ ok: true });
});
