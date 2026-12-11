import { NextRequest, NextResponse } from "next/server";
import { one, query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";
import { LIVE_CHEF_SQL } from "@/lib/chef-live";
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
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { inquiryId, amountCents, note } = await request.json().catch(() => ({}));
    const amount = Number(amountCents);
    if (!/^[0-9a-f-]{36}$/i.test(String(inquiryId)) || !Number.isInteger(amount)) {
      return NextResponse.json({ error: "Invalid quote" }, { status: 400 });
    }

    const inquiry = await one<{ id: string; chef_id: string; status: string | null; paid_at: Date | null; name: string; email: string; event_type: string | null; event_date: string | null }>(
      "select id, chef_id, status, paid_at, name, email, event_type, event_date from hire_inquiries where id = $1", [inquiryId]);
    if (!inquiry || inquiry.chef_id !== user.id) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }
    if (inquiry.paid_at) return NextResponse.json({ error: "Already paid" }, { status: 409 });

    const chef = await one<{ name: string | null; slug: string | null; currency: string | null; stripe_account_id: string | null }>(
      `select name, slug, currency, stripe_account_id from chefs where id = $1 and ${LIVE_CHEF_SQL}`, [user.id]);
    if (!chef || !(await canTakePayments(chef.stripe_account_id))) {
      return NextResponse.json({ error: "Finish your Stripe setup first" }, { status: 409 });
    }

    const currency = chefCurrency(chef);
    const limits = TIP_LIMITS[currency];
    if (amount < limits.min || amount > limits.max * BOOKING_MAX_MULTIPLE) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    await query(
      "update hire_inquiries set quote_cents = $2, quote_currency = $3, quote_note = $4, status = $5 where id = $1",
      [
        inquiry.id,
        amount,
        currency,
        typeof note === "string" ? note.trim().slice(0, 300) || null : null,
        inquiry.status === "new" ? "contacted" : inquiry.status,
      ],
    );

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
