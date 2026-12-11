import "server-only";

import { userForToken, type AuthUser } from "@/lib/auth/server";

// Shared pieces for the iPhone and Android app's API (/api/app/...).
// The app only ever sends `Authorization: Bearer <app session token>`.
// Cookies are ignored here on purpose: these routes are for the app, so a
// browser on another site can never act for a signed-in chef.

export const noStore = { "Cache-Control": "no-store" };

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: noStore });

export const fail = (error: string, status = 400) => json({ error }, status);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export function bearerToken(request: Request) {
  const value = request.headers.get("authorization");
  return value?.startsWith("Bearer ") ? value.slice(7).trim() : null;
}

/** The signed-in account for this request, or null. */
export async function appUser(request: Request): Promise<AuthUser | null> {
  try {
    return await userForToken(bearerToken(request));
  } catch {
    return null;
  }
}

/** The signed-in account, or a 401 the app answers by signing out. */
export async function requireUser(request: Request): Promise<AuthUser | Response> {
  return (await appUser(request)) ?? fail("Sign in again.", 401);
}

/** The JSON body as a plain object. Anything else reads as empty. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.json().catch(() => null);
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

/** Turns an unexpected error into a plain 500 instead of a stack trace. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error("app api failed", err instanceof Error ? err.message : err);
      return fail("Something went wrong. Please try again.", 500);
    }
  };
}

/** Trimmed text up to `max` characters; empty becomes null. Undefined when not text. */
export function text(value: unknown, max: number): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  if (clean.length > max) return undefined;
  return clean || null;
}

/** YYYY-MM-DD that is a real calendar day. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** A whole number from a query string, kept between min and max. */
export function intParam(value: string | null, fallback: number, min: number, max: number) {
  const n = Number(value);
  if (!value || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}
