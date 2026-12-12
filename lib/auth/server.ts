import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { one, query } from "@/lib/db";

// Tip a Chef's own accounts (replaced Supabase Auth on 2026-12-11), same design as MixMasterAI's.
// Browsers carry a random session token in an httpOnly cookie; apps send it as a Bearer token.
// Only a SHA-256 of any token is ever stored.

export const SESSION_COOKIE = "tac_session";
/** Not secret: lets browser code skip the "who am I" request when nobody is signed in. */
export const SIGNED_IN_COOKIE = "tac_signed_in";
const SESSION_DAYS = 90;
const EXTEND_WHEN_DAYS_LEFT = 60;

export type AuthUser = {
  id: string;
  email: string;
  email_confirmed_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  full_name: string | null;
  has_password: boolean;
  google: boolean;
  apple: boolean;
};

type UserRow = {
  id: string; email: string; email_confirmed_at: Date | null; created_at: Date; last_sign_in_at: Date | null;
  full_name: string | null; password_hash: string | null; google_sub: string | null; apple_sub: string | null;
};

const iso = (value: Date | null) => (value ? new Date(value).toISOString() : null);

export function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    email_confirmed_at: iso(row.email_confirmed_at),
    created_at: iso(row.created_at)!,
    last_sign_in_at: iso(row.last_sign_in_at),
    full_name: row.full_name,
    has_password: Boolean(row.password_hash),
    google: Boolean(row.google_sub),
    apple: Boolean(row.apple_sub),
  };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const USER_COLUMNS = "id, email, email_confirmed_at, created_at, last_sign_in_at, full_name, password_hash, google_sub, apple_sub";

export type { UserRow };

export async function getUserRowById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return one<UserRow>(`select ${USER_COLUMNS} from users where id = $1`, [id]);
}

export async function getUserRowByEmail(email: string) {
  return one<UserRow>(`select ${USER_COLUMNS} from users where email = $1`, [normalizeEmail(email)]);
}

export async function getUserById(id: string) {
  const row = await getUserRowById(id);
  return row ? toAuthUser(row) : null;
}

/** Finds the account for an email, or creates an unconfirmed one (no password, no session). */
export async function ensureUser(email: string) {
  const address = normalizeEmail(email);
  await query("insert into users (email) values ($1) on conflict (email) do nothing", [address]);
  const row = await getUserRowByEmail(address);
  if (!row) throw new Error("Unable to prepare the account.");
  return toAuthUser(row);
}

// Sessions ---------------------------------------------------------------------

export async function createSession(userId: string, kind: "web" | "app" = "web") {
  const token = newToken();
  await query(
    `insert into sessions (token_hash, user_id, kind, expires_at) values ($1, $2, $3, now() + make_interval(days => $4))`,
    [hashToken(token), userId, kind, SESSION_DAYS],
  );
  await query("update users set last_sign_in_at = now() where id = $1", [userId]);
  return token;
}

export async function userForToken(token: string | null | undefined) {
  if (!token || token.length < 20 || token.length > 200) return null;
  const tokenHash = hashToken(token);
  const row = await one<UserRow & { expires_at: Date }>(
    `select ${USER_COLUMNS.split(", ").map((c) => `u.${c}`).join(", ")}, s.expires_at
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash],
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() - Date.now() < EXTEND_WHEN_DAYS_LEFT * 86_400_000) {
    void query(`update sessions set expires_at = now() + make_interval(days => $2), last_seen_at = now() where token_hash = $1`, [tokenHash, SESSION_DAYS]).catch(() => undefined);
  }
  return toAuthUser(row);
}

function bearer(value: string | null) {
  return value?.startsWith("Bearer ") ? value.slice(7).trim() : null;
}

/** The signed-in account for this request (cookie for the website, Bearer token for the apps). */
export async function getCurrentUser(request?: Request): Promise<AuthUser | null> {
  try {
    const token = request
      ? bearer(request.headers.get("authorization")) ?? readCookie(request.headers.get("cookie"), SESSION_COOKIE)
      : bearer((await headers()).get("authorization")) ?? (await cookies()).get(SESSION_COOKIE)?.value;
    return await userForToken(token);
  } catch {
    return null;
  }
}

function readCookie(header: string | null, name: string) {
  for (const part of (header ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

const secureCookies = () => process.env.NODE_ENV === "production";

/** Signs this browser in (route handlers and server actions only). */
export async function startBrowserSession(userId: string) {
  const token = await createSession(userId, "web");
  const jar = await cookies();
  const maxAge = SESSION_DAYS * 86_400 * 4; // the database decides when it ends
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: secureCookies(), sameSite: "lax", path: "/", maxAge });
  jar.set(SIGNED_IN_COOKIE, "1", { httpOnly: false, secure: secureCookies(), sameSite: "lax", path: "/", maxAge });
}

export async function endBrowserSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hashToken(token)]).catch(() => undefined);
  jar.set(SESSION_COOKIE, "", { httpOnly: true, secure: secureCookies(), sameSite: "lax", path: "/", maxAge: 0 });
  jar.set(SIGNED_IN_COOKIE, "", { httpOnly: false, secure: secureCookies(), sameSite: "lax", path: "/", maxAge: 0 });
}

export async function endAllSessions(userId: string, exceptToken?: string) {
  await query("delete from sessions where user_id = $1 and token_hash <> $2", [userId, exceptToken ? hashToken(exceptToken) : ""]);
}

export async function currentSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

// One-time email links -----------------------------------------------------------

export type TokenPurpose = "magic" | "signup" | "reset" | "email_change";
const TOKEN_MINUTES: Record<TokenPurpose, number> = { magic: 60, signup: 24 * 60, reset: 60, email_change: 24 * 60 };

export async function issueEmailToken(userId: string, purpose: TokenPurpose, newEmail?: string) {
  const token = newToken();
  await query(
    `insert into auth_tokens (token_hash, user_id, purpose, new_email, expires_at) values ($1, $2, $3, $4, now() + make_interval(mins => $5))`,
    [hashToken(token), userId, purpose, newEmail ?? null, TOKEN_MINUTES[purpose]],
  );
  return token;
}

/**
 * Uses an email link. A link keeps working for 10 minutes after its first use, so a mail
 * scanner that opens it first doesn't leave the person with a dead link.
 */
export async function redeemEmailToken(token: string) {
  if (!token || token.length > 200) return null;
  return one<{ user_id: string; purpose: TokenPurpose; new_email: string | null }>(
    `update auth_tokens set used_at = coalesce(used_at, now())
      where token_hash = $1 and expires_at > now() and (used_at is null or used_at > now() - interval '10 minutes')
      returning user_id, purpose, new_email`,
    [hashToken(token)],
  );
}

/** Cross-instance limit for outgoing account emails: 5 an hour per address. */
export async function emailAllowed(email: string, purpose: string) {
  const row = await one<{ count: string }>(
    "select count(*) from auth_email_log where email = $1 and purpose not like 'pw_%' and created_at > now() - interval '1 hour'",
    [normalizeEmail(email)],
  );
  if (Number(row?.count ?? 0) >= 5) return false;
  await query("insert into auth_email_log (email, purpose) values ($1, $2)", [normalizeEmail(email), purpose]);
  return true;
}

/** Failed password attempts: 10 per 15 minutes per address. */
export async function passwordAttemptsLeft(email: string) {
  const row = await one<{ count: string }>(
    "select count(*) from auth_email_log where email = $1 and purpose = 'pw_fail' and created_at > now() - interval '15 minutes'",
    [normalizeEmail(email)],
  );
  return Number(row?.count ?? 0) < 10;
}

export async function recordPasswordFailure(email: string) {
  await query("insert into auth_email_log (email, purpose) values ($1, 'pw_fail')", [normalizeEmail(email)]);
}

/** The site's own origin, e.g. https://tipachef.com. */
export function siteOrigin(request?: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  return request ? new URL(request.url).origin : "https://tipachef.com";
}

/** Same-site check for state-changing account requests from the website. */
export function sameOrigin(request: Request) {
  const source = request.headers.get("origin");
  if (!source) return false;
  try {
    const allowed = new Set([new URL(request.url).origin, siteOrigin(request)]);
    const apex = siteOrigin(request).replace("://www.", "://");
    allowed.add(apex);
    allowed.add(apex.replace("://", "://www."));
    return allowed.has(source);
  } catch {
    return false;
  }
}

/** Checks an email and password. Returns the account, or a short reason with an HTTP status. */
export async function checkPassword(rawEmail: unknown, rawPassword: unknown): Promise<{ user: AuthUser } | { error: string; status: number }> {
  const { verifyPassword } = await import("@/lib/auth/password");
  const email = typeof rawEmail === "string" ? normalizeEmail(rawEmail) : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  if (!email || email.length > 254 || !password || password.length > 128) return { error: "Wrong email or password.", status: 400 };
  if (!(await passwordAttemptsLeft(email))) return { error: "Too many tries. Wait 15 minutes or use a sign-in link.", status: 429 };
  const row = await getUserRowByEmail(email);
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    await recordPasswordFailure(email);
    return { error: "Wrong email or password.", status: 400 };
  }
  if (!row.email_confirmed_at) return { error: "Confirm your email first. The link is in your inbox.", status: 400 };
  return { user: toAuthUser(row) };
}

/** True when the request carries an app's Bearer token. */
export function hasBearer(request: Request) {
  return Boolean(bearer(request.headers.get("authorization")));
}

/**
 * For requests that change something: the apps send a Bearer token, which
 * another site can't attach; a browser request must come from this site.
 */
export function writeAllowed(request: Request) {
  return hasBearer(request) || sameOrigin(request);
}

/** A path on this site to land on after signing in, or the fallback. */
export function safeNext(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("/") || value.startsWith("//")) return fallback;
  if (/[\\@\s\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
