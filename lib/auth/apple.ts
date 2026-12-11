import "server-only";

import { createPublicKey, createVerify, type JsonWebKey } from "node:crypto";
import { one, query } from "@/lib/db";
import { USER_COLUMNS, normalizeEmail, toAuthUser, type UserRow } from "@/lib/auth/server";

// Sign in with Apple from the iPhone app: the app sends Apple's identity
// token, which is checked here against Apple's published keys.

type AppleClaims = { iss: string; aud: string; sub: string; exp: number; email?: string; email_verified?: string | boolean; nonce?: string };

let keys: { at: number; list: (JsonWebKey & { kid: string })[] } | null = null;

async function appleKeys() {
  if (keys && Date.now() - keys.at < 60 * 60 * 1000) return keys.list;
  const res = await fetch("https://appleid.apple.com/auth/keys", { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("Apple keys unavailable");
  keys = { at: Date.now(), list: ((await res.json()) as { keys: (JsonWebKey & { kid: string })[] }).keys };
  return keys.list;
}

const fromB64 = (s: string) => Buffer.from(s, "base64url");

export async function verifyAppleIdToken(idToken: string, nonce?: string) {
  if (!idToken || idToken.length > 4096) return null;
  const [h, p, sig] = idToken.split(".");
  if (!h || !p || !sig) return null;
  const header = JSON.parse(fromB64(h).toString("utf8")) as { kid?: string; alg?: string };
  if (header.alg !== "RS256" || !header.kid) return null;
  const jwk = (await appleKeys()).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${h}.${p}`);
  if (!verifier.verify(createPublicKey({ key: jwk, format: "jwk" }), fromB64(sig))) return null;

  const claims = JSON.parse(fromB64(p).toString("utf8")) as AppleClaims;
  const audiences = (process.env.APPLE_CLIENT_ID || "com.tipachef.app").split(",").map((s) => s.trim());
  if (claims.iss !== "https://appleid.apple.com" || !audiences.includes(claims.aud)) return null;
  if (!claims.sub || claims.exp * 1000 < Date.now()) return null;
  if (nonce && claims.nonce !== nonce) return null;
  const verified = claims.email_verified === true || claims.email_verified === "true";
  return { sub: claims.sub, email: claims.email && verified ? normalizeEmail(claims.email) : null };
}

/** The account for a verified Apple identity: by Apple id, then by email. */
export async function userForApple(identity: { sub: string; email: string | null }, name: string | null) {
  const bySub = await one<UserRow>(`select ${USER_COLUMNS} from users where apple_sub = $1`, [identity.sub]);
  if (bySub) return toAuthUser(bySub);
  if (!identity.email) return null; // first sign-in always carries the email
  await query(
    `insert into users (email, apple_sub, full_name, email_confirmed_at) values ($1, $2, $3, now())
     on conflict (email) do update set apple_sub = coalesce(users.apple_sub, excluded.apple_sub),
       password_hash = case when users.email_confirmed_at is null then null else users.password_hash end,
       full_name = coalesce(users.full_name, excluded.full_name), email_confirmed_at = coalesce(users.email_confirmed_at, now())`,
    [identity.email, identity.sub, name],
  );
  const row = await one<UserRow>(`select ${USER_COLUMNS} from users where email = $1`, [identity.email]);
  return row ? toAuthUser(row) : null;
}
