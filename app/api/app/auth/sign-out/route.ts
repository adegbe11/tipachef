import { hashToken } from "@/lib/auth/server";
import { query } from "@/lib/db";
import { bearerToken, json } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ends this app session only. Other devices stay signed in.
export async function POST(request: Request) {
  const token = bearerToken(request);
  if (token) await query("delete from sessions where token_hash = $1 and kind = 'app'", [hashToken(token)]).catch(() => undefined);
  return json({ ok: true });
}
