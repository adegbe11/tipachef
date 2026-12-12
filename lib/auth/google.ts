import "server-only";

import { one, query } from "@/lib/db";
import { USER_COLUMNS, getUserRowByEmail, normalizeEmail, toAuthUser, type UserRow } from "@/lib/auth/server";

// Google sign-in: the browser goes to Google with response_type=id_token and a nonce,
// comes back to /auth/google, and the ID token is checked here with Google.

export const GOOGLE_COOKIE = "tac_google";

export function googleClientId() {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
}

type GoogleClaims = { aud: string; iss: string; sub: string; email?: string; email_verified?: string | boolean; exp: string; nonce?: string; name?: string };

export async function verifyGoogleIdToken(idToken: string, nonce: string) {
  const clientId = googleClientId();
  if (!clientId || !idToken || idToken.length > 4096) return null;
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const claims = (await response.json()) as GoogleClaims;
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (claims.aud !== clientId || !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)) return null;
  if (!claims.sub || !claims.email || !verified || Number(claims.exp) * 1000 < Date.now()) return null;
  if (!nonce || claims.nonce !== nonce) return null;
  return { sub: claims.sub, email: normalizeEmail(claims.email), name: claims.name?.slice(0, 120) || null };
}

/** The account for a verified Google identity: by Google id first, then by verified email. */
export async function userForGoogle(identity: { sub: string; email: string; name: string | null }) {
  const bySub = await one<{ id: string }>("select id from users where google_sub = $1", [identity.sub]);
  if (bySub) {
    await query(
      `update users set password_hash = case when email_confirmed_at is null then null else password_hash end,
         email_confirmed_at = coalesce(email_confirmed_at, now()), full_name = coalesce(full_name, $2) where id = $1`,
      [bySub.id, identity.name]);
  } else {
    // Google has verified this inbox, so linking to (or creating) the email account is safe.
    await query(
      `insert into users (email, google_sub, full_name, email_confirmed_at) values ($1, $2, $3, now())
       on conflict (email) do update set google_sub = coalesce(users.google_sub, excluded.google_sub),
         -- A password typed at sign-up by someone who never proved this inbox must not survive.
         password_hash = case when users.email_confirmed_at is null then null else users.password_hash end,
         full_name = coalesce(users.full_name, excluded.full_name), email_confirmed_at = coalesce(users.email_confirmed_at, now())`,
      [identity.email, identity.sub, identity.name],
    );
  }
  const row = bySub
    ? await one<UserRow>(`select ${USER_COLUMNS} from users where id = $1`, [bySub.id])
    : await getUserRowByEmail(identity.email);
  return row ? toAuthUser(row) : null;
}
