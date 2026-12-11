import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { one } from "@/lib/db";
import { platformFee } from "@/lib/currency";
import { canTakePayments } from "@/lib/stripe-status";

export const dynamic = "force-dynamic";

function esc(t: string) {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function page(message: string, status = 200) {
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tip a Chef</title><body style="font-family:-apple-system,system-ui,sans-serif;padding:48px 24px;text-align:center;color:#26261F;background:#F4F2EE"><p style="font-size:18px">${esc(message)}</p><p><a href="/" style="color:#8A6A2E">tipachef.com</a></p></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

/**
 * The payment link a chef sends for a quoted booking. Each visit creates a
 * fresh Stripe Checkout, so the link works for as long as the quote is open.
 */
export async function GET(request: NextRequest, ctx: { params: { id: string } }) {
  try {
    return await handle(request, ctx.params.id);
  } catch (err) {
    console.error("pay link failed", err instanceof Error ? err.message : err);
    return page("Something went wrong. Please try the link again.", 500);
  }
}

// Link previews in chat apps fetch the URL too. They get the page without a
// checkout being made for them.
const PREVIEW_BOT = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|linkedin/i;

async function handle(request: NextRequest, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return page("This payment link is not valid.", 404);

  const inquiry = await one<{
    id: string; chef_id: string; email: string | null; status: string | null; blocked: boolean; paid_at: Date | null;
    quote_cents: number | null; quote_currency: string | null; quote_note: string | null; event_type: string | null; event_date: string | null;
  }>(
    `select id, chef_id, email, status, blocked, paid_at, quote_cents, quote_currency, quote_note, event_type, event_date
       from hire_inquiries where id = $1`, [id]);
  if (!inquiry || !inquiry.quote_cents) return page("This payment link is not active.", 404);
  if (inquiry.blocked || (inquiry.status === "closed" && !inquiry.paid_at)) return page("This request is closed.", 410);

  const chef = await one<{ id: string; name: string | null; slug: string; stripe_account_id: string | null }>(
    "select id, name, slug, stripe_account_id from chefs where id = $1", [inquiry.chef_id]);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (chef && inquiry.paid_at) return NextResponse.redirect(`${appUrl}/${chef.slug}?booking=paid`, 303);
  if (!chef || !(await canTakePayments(chef.stripe_account_id))) return page("This chef cannot take payments right now.", 409);
  if (PREVIEW_BOT.test(request.headers.get("user-agent") ?? "")) return page(`Booking with ${chef.name ?? chef.slug}. Open this link to pay.`);

  const amount = Number(inquiry.quote_cents);
  const currency = String(inquiry.quote_currency || "EUR").toLowerCase();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: inquiry.email || undefined,
    line_items: [
      {
        price_data: {
          currency,
          unit_amount: amount,
          product_data: {
            name: `Booking with ${chef.name ?? chef.slug}`,
            description:
              [inquiry.event_type, inquiry.event_date, inquiry.quote_note].filter(Boolean).join(" · ").slice(0, 300) || undefined,
          },
        },
        quantity: 1,
      },
    ],
    payment_intent_data: {
      application_fee_amount: platformFee(amount),
      transfer_data: { destination: chef.stripe_account_id! },
    },
    metadata: { kind: "booking", inquiry_id: inquiry.id, chef_id: chef.id, chef_slug: chef.slug },
    success_url: `${appUrl}/${chef.slug}?booking=paid&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/${chef.slug}`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
  });

  return NextResponse.redirect(session.url!, 303);
}
