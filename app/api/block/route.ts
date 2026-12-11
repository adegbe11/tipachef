import { NextRequest, NextResponse } from "next/server";
import { one, tx } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A chef blocks the diner behind one of their requests. The request is
 * closed and that email address can no longer send this chef requests.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId } = await request.json().catch(() => ({}));
    if (!UUID.test(String(inquiryId ?? ""))) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

    const inquiry = await one<{ id: string; chef_id: string; email: string }>(
      "select id, chef_id, email from hire_inquiries where id = $1", [inquiryId]);
    if (!inquiry || inquiry.chef_id !== user.id) return NextResponse.json({ error: "Request not found" }, { status: 404 });

    await tx(async (q) => {
      await q("insert into chef_blocks (chef_id, email) values ($1, $2) on conflict (chef_id, email) do nothing",
        [user.id, String(inquiry.email).toLowerCase()]);
      await q("update hire_inquiries set status = 'closed', blocked = true where id = $1", [inquiry.id]);
    });

    return NextResponse.json({ blocked: true });
  } catch (err) {
    console.error("block failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
