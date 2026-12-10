/**
 * Checks an address before Supabase sends to it. Every confirmation or reset
 * email sent to a mistyped or throwaway address bounces, and too many bounces
 * get the project's email sending restricted.
 */

// Common misspellings of the big mail providers, mapped to the real domain.
const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com",
  "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmail.om": "gmail.com",
  "gmaill.com": "gmail.com", "gnail.com": "gmail.com", "gmail.comm": "gmail.com", "gmali.com": "gmail.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahoo.con": "yahoo.com",
  "hotmal.com": "hotmail.com", "hotmial.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com", "outloo.com": "outlook.com", "outlook.co": "outlook.com", "outlook.con": "outlook.com",
  "iclod.com": "icloud.com", "icloud.co": "icloud.com", "icoud.com": "icloud.com", "icloud.con": "icloud.com",
};

// Throwaway inbox services: addresses that stop existing within hours.
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "fakeinbox.com",
  "throwawaymail.com", "mintemail.com", "emailondeck.com", "mohmal.com", "tempail.com", "burnermail.io",
  "euploading.com",
]);

// Domains that are never real inboxes.
const RESERVED = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|local)$/;

export type EmailCheck = { ok: true; email: string } | { ok: false; error: string; suggestion?: string };

export function checkEmail(raw: string): EmailCheck {
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (at < 1 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || local.startsWith(".") || local.endsWith(".") || local.includes(".."))
    return { ok: false, error: "Enter a full email address, like name@gmail.com." };
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(domain) || domain.split(".").some((p) => !p || p.startsWith("-") || p.endsWith("-")))
    return { ok: false, error: "That email address doesn’t look complete. Check the part after the @." };
  if (TYPOS[domain]) {
    const suggestion = `${local}@${TYPOS[domain]}`;
    return { ok: false, error: `Did you mean ${suggestion}?`, suggestion };
  }
  if (RESERVED.test(domain)) return { ok: false, error: "Use an email address you can open." };
  if (DISPOSABLE.has(domain)) return { ok: false, error: "Temporary email addresses can’t be used. Use one you’ll keep." };
  return { ok: true, email };
}
