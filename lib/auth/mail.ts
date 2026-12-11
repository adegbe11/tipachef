import "server-only";

// Account emails go out through Resend's HTTP API.

type Kind = "magic" | "signup" | "reset" | "email_change";

const COPY: Record<Kind, { subject: string; heading: string; button: string; note: string }> = {
  magic: { subject: "Your Tip a Chef sign-in link", heading: "Sign in to Tip a Chef", button: "Sign in", note: "This link works for 1 hour." },
  signup: { subject: "Confirm your Tip a Chef account", heading: "Confirm your email", button: "Confirm email", note: "This link works for 24 hours." },
  reset: { subject: "Reset your Tip a Chef password", heading: "Reset your password", button: "Choose a new password", note: "This link works for 1 hour." },
  email_change: { subject: "Confirm your new Tip a Chef email", heading: "Confirm your new email", button: "Confirm new email", note: "This link works for 24 hours." },
};

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function accountEmail(kind: Kind, link: string) {
  const copy = COPY[kind];
  const href = escape(link);
  const html = `<!doctype html><html><body style="margin:0;background:#F4F2EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2EE;padding:40px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border-radius:20px;padding:36px 32px">
<tr><td style="color:#8A6A2E;font-size:13px;font-weight:700;letter-spacing:.12em">TIP A CHEF</td></tr>
<tr><td style="color:#1a1208;font-size:26px;font-weight:700;padding:18px 0 24px">${copy.heading}</td></tr>
<tr><td><a href="${href}" style="display:inline-block;background:#1a1208;color:#F4E3C1;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:999px">${copy.button}</a></td></tr>
<tr><td style="color:#6b6b6b;font-size:13px;line-height:1.5;padding-top:24px">${copy.note} If you didn't ask for it, ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${copy.heading}\n\n${copy.button}: ${link}\n\n${copy.note} If you didn't ask for it, ignore this email.`;
  return { subject: copy.subject, html, text };
}

export async function sendAccountEmail(to: string, kind: Kind, link: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email is not configured.");
  const from = process.env.EMAIL_FROM || "Tip a Chef <hello@tipachef.com>";
  const { subject, html, text } = accountEmail(kind, link);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email provider rejected delivery (${response.status}).`);
}
