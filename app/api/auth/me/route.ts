import { getCurrentUser } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  const body = user
    ? { user: { id: user.id, email: user.email, email_confirmed_at: user.email_confirmed_at, full_name: user.full_name, has_password: user.has_password, google: user.google, apple: user.apple } }
    : { user: null };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
