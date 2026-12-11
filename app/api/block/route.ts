import { NextRequest, NextResponse } from "next/server";
import { adminClient, getRequestUser } from "@/lib/supabase/user";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A chef blocks the diner behind one of their requests. The request is
 * closed and that email address can no longer send this chef requests.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId } = await request.json().catch(() => ({}));
    if (!UUID.test(String(inquiryId ?? ""))) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

    const db = adminClient();
    const { data: inquiry } = await db
      .from("hire_inquiries")
      .select("id, chef_id, email")
      .eq("id", inquiryId)
      .maybeSingle();
    if (!inquiry || inquiry.chef_id !== user.id) return NextResponse.json({ error: "Request not found" }, { status: 404 });

    const { error } = await db
      .from("chef_blocks")
      .upsert({ chef_id: user.id, email: String(inquiry.email).toLowerCase() }, { onConflict: "chef_id,email" });
    if (error) throw new Error(error.message);

    await db.from("hire_inquiries").update({ status: "closed" }).eq("id", inquiry.id);
    await db.from("hire_inquiries").update({ blocked: true }).eq("id", inquiry.id);

    return NextResponse.json({ blocked: true });
  } catch (err) {
    console.error("block failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
