import type { NextRequest } from "next/server";

/**
 * A simple per-instance limit on how often one visitor can call a public
 * endpoint. Each server instance counts on its own, so this slows down
 * scripts and floods rather than stopping a determined attacker.
 */
const hits = new Map<string, number[]>();

export function clientIp(request: NextRequest | Request): string {
  const h = request.headers;
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

/** True when `key` has made fewer than `max` calls in the last `windowMs`. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    hits.forEach((v, k) => {
      if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    });
  }
  return true;
}

export const TOO_MANY = { error: "Too many requests. Please wait a few minutes and try again." };
