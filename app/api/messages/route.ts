import { NextRequest, NextResponse } from "next/server";
import { adminClient, getRequestUser } from "@/lib/supabase/user";
import { sendEmail, firstName } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * A chef writes to a diner. Diners have no account and no inbox, so the
 * message is kept in the thread and emailed to them, with the chef's own
 * address as reply-to so the conversation carries on by email.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId, body } = await request.json();
    const text = typeof body === "string" ? body.trim().slice(0, 4_000) : "";
    if (!/^[0-9a-f-]{36}$/i.test(String(inquiryId)) || !text) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const db = adminClient();
    const { data: inquiry } = await db
      .from("hire_inquiries")
      .select("id, chef_id, name, email, event_type")
      .eq("id", inquiryId)
      .maybeSingle();
    if (!inquiry || inquiry.chef_id !== user.id) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }

    const { error } = await db.from("messages").insert({
      inquiry_id: inquiry.id,
      chef_id: user.id,
      sender: "chef",
      body: text,
    });
    if (error) throw new Error(error.message);

    const { data: chef } = await db.from("chefs").select("name, slug").eq("id", user.id).maybeSingle();
    const chefName = chef?.name ?? chef?.slug ?? "Your chef";
    const emailed = await sendEmail({
      to: inquiry.email,
      replyTo: user.email,
      subject: `${chefName} about your ${inquiry.event_type || "booking"}`,
      text: `Hi ${firstName(inquiry.name)},\n\n${text}\n\n${chefName}\n\nReply to this email to answer.`,
    });

    return NextResponse.json({ ok: true, emailed });
  } catch (err) {
    console.error("messages failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
