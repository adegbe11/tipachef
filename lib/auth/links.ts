import "server-only";

import { emailAllowed, issueEmailToken, type TokenPurpose } from "@/lib/auth/server";
import { sendAccountEmail } from "@/lib/auth/mail";

export class EmailThrottled extends Error {}

/** Emails a one-time link that lands on /auth/confirm and then on `next`. */
export async function sendAccountLink(opts: { userId: string; to: string; purpose: TokenPurpose; origin: string; next: string; newEmail?: string }) {
  if (!(await emailAllowed(opts.to, opts.purpose))) throw new EmailThrottled("Too many emails.");
  const token = await issueEmailToken(opts.userId, opts.purpose, opts.newEmail);
  const link = new URL("/auth/confirm", opts.origin);
  link.searchParams.set("t", token);
  link.searchParams.set("next", opts.next);
  await sendAccountEmail(opts.to, opts.purpose, link.toString());
}
