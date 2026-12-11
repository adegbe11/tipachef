import { NextRequest, NextResponse } from "next/server";
import { adminClient, getRequestUser } from "@/lib/supabase/user";
import { TIP_LIMITS, BOOKING_MAX_MULTIPLE, chefCurrency, formatMinor } from "@/lib/currency";
import { sendEmail, firstName } from "@/lib/email";
import { canTakePayments } from "@/lib/stripe-status";

export const dynamic = "force-dynamic";

/**
 * A chef prices a booking request. Returns a payment link the chef sends to
 * the diner however they talk (WhatsApp, email, text). The link is ours, not
 * Stripe's, so it never expires: each visit makes a fresh checkout.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId, amountCents, note } = await request.json();
    const amount = Number(amountCents);
    if (!/^[0-9a-f-]{36}$/i.test(String(inquiryId)) || !Number.isInteger(amount)) {
      return NextResponse.json({ error: "Invalid quote" }, { status: 400 });
    }

    const db = adminClient();
    const { data: inquiry } = await db
      .from("hire_inquiries")
      .select("id, chef_id, status, paid_at, name, email, event_type, event_date")
      .eq("id", inquiryId)
      .maybeSingle();
    if (!inquiry || inquiry.chef_id !== user.id) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    if (inquiry.paid_at) return NextResponse.json({ error: "Already paid" }, { status: 409 });

    const { data: chef } = await db.from("chefs").select("*").eq("id", user.id).single();
    if (!chef || !(await canTakePayments(chef.stripe_account_id))) {
      return NextResponse.json({ error: "Finish your Stripe setup first" }, { status: 409 });
    }

    const currency = chefCurrency(chef);
    const limits = TIP_LIMITS[currency];
    if (amount < limits.min || amount > limits.max * BOOKING_MAX_MULTIPLE) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const { error } = await db
      .from("hire_inquiries")
      .update({
        quote_cents: amount,
        quote_currency: currency,
        quote_note: typeof note === "string" ? note.trim().slice(0, 300) || null : null,
        status: inquiry.status === "new" ? "contacted" : inquiry.status,
      })
      .eq("id", inquiry.id);
    if (error) throw new Error(error.message);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const url = `${appUrl}/pay/${inquiry.id}`;
    const cleanNote = typeof note === "string" ? note.trim().slice(0, 300) : "";
    const chefName = chef.name ?? chef.slug ?? "Your chef";
    const emailed = await sendEmail({
      to: inquiry.email,
      replyTo: user.email,
      subject: `${chefName} sent you a price`,
      text: [
        `Hi ${firstName(inquiry.name)},`,
        `${chefName} can do your ${inquiry.event_type || "booking"}${inquiry.event_date ? ` on ${inquiry.event_date}` : ""} for ${formatMinor(amount, currency)}.`,
        cleanNote ? `"${cleanNote}"` : "",
        `Pay here to confirm: ${url}`,
        `Questions? Reply to this email.`,
      ].filter(Boolean).join("\n\n"),
    });
    return NextResponse.json({ url, currency, emailed });
  } catch (err) {
    console.error("quotes failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
