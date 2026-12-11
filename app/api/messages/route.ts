import { NextRequest, NextResponse } from "next/server";
import { one, query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";
import { sendEmail, firstName } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * A chef writes to a diner. Diners have no account and no inbox, so the
 * message is kept in the thread and emailed to them, with the chef's own
 * address as reply-to so the conversation carries on by email.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId, body } = await request.json().catch(() => ({}));
    const text = typeof body === "string" ? body.trim().slice(0, 4_000) : "";
    if (!/^[0-9a-f-]{36}$/i.test(String(inquiryId)) || !text) {
      return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    }

    const inquiry = await one<{ id: string; chef_id: string; name: string; email: string; event_type: string | null }>(
      "select id, chef_id, name, email, event_type from hire_inquiries where id = $1", [inquiryId]);
    if (!inquiry || inquiry.chef_id !== user.id) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }

    await query("insert into messages (inquiry_id, chef_id, sender, body) values ($1, $2, 'chef', $3)", [inquiry.id, user.id, text]);

    const chef = await one<{ name: string | null; slug: string | null }>("select name, slug from chefs where id = $1", [user.id]);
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
