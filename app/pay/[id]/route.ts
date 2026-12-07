import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/user";
import { platformFee } from "@/lib/currency";

export const dynamic = "force-dynamic";

function page(message: string, status = 200) {
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tip a Chef</title><body style="font-family:-apple-system,system-ui,sans-serif;padding:48px 24px;text-align:center;color:#26261F;background:#F4F2EE"><p style="font-size:18px">${message}</p><p><a href="/" style="color:#8A6A2E">tipachef.com</a></p></body>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

/**
 * The payment link a chef sends for a quoted booking. Each visit creates a
 * fresh Stripe Checkout, so the link works for as long as the quote is open.
 */
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const id = params.id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return page("This payment link is not valid.", 404);

  const db = adminClient();
  const { data: inquiry } = await db.from("hire_inquiries").select("*").eq("id", id).maybeSingle();
  if (!inquiry || !inquiry.quote_cents) return page("This payment link is not active.", 404);

  const { data: chef } = await db
    .from("chefs")
    .select("id, name, slug, stripe_account_id")
    .eq("id", inquiry.chef_id)
    .maybeSingle();
  if (!chef?.stripe_account_id) return page("This chef cannot take payments right now.", 409);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (inquiry.paid_at) return NextResponse.redirect(`${appUrl}/${chef.slug}?booking=paid`, 303);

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
      transfer_data: { destination: chef.stripe_account_id },
    },
    metadata: { kind: "booking", inquiry_id: inquiry.id, chef_id: chef.id, chef_slug: chef.slug },
    success_url: `${appUrl}/${chef.slug}?booking=paid&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/${chef.slug}`,
  });

  return NextResponse.redirect(session.url!, 303);
}
