import { one } from "./db";

/**
 * Transactional email through Resend's HTTP API.
 *
 * Needs RESEND_API_KEY and EMAIL_FROM (an address on a domain verified in
 * Resend, e.g. "Tip a Chef <bookings@tipachef.com>"). Without them nothing is
 * sent and the caller carries on: email is never allowed to fail a payment
 * or a booking.
 */

export type Email = {
  to: string;
  subject: string;
  text: string;
  /** Where the recipient's reply goes, usually the chef. */
  replyTo?: string | null;
};

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(mail: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !mail.to) return false;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: mail.subject.slice(0, 200),
        text: `${mail.text}\n\nTip a Chef\n${process.env.NEXT_PUBLIC_APP_URL ?? "https://tipachef.com"}`,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!res.ok) {
      console.error("Email failed", res.status, (await res.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error("Email failed", err instanceof Error ? err.message : err);
    return false;
  }
}

/** The chef's sign-in email. chefs.id is the account's user id. */
export async function chefEmail(chefId: string): Promise<string | null> {
  try {
    const row = await one<{ email: string }>("select email from users where id = $1", [chefId]);
    return row?.email ?? null;
  } catch {
    return null;
  }
}

/** First word of a name, for greetings. */
export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] || "there";
}
