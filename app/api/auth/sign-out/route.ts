import { endBrowserSession, sameOrigin } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Please open this page from Tip a Chef." }, { status: 403 });
  await endBrowserSession();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
