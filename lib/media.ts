import "server-only";

import { createHmac, randomBytes } from "node:crypto";

// Photos live on Cloudflare R2 behind media.tipachef.com (media-worker/).
export const MEDIA_ORIGIN = process.env.NEXT_PUBLIC_MEDIA_URL || "https://media.tipachef.com";

const secret = () => {
  const s = process.env.MEDIA_SECRET;
  if (!s) throw new Error("MEDIA_SECRET is not configured.");
  return s;
};

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/avif": "avif",
};

export const PHOTO_TYPES = Object.keys(EXT);
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

/** A new, never-used key for one of a chef's photos. */
export function photoKey(chefId: string, kind: string, contentType: string): string | null {
  const ext = EXT[contentType];
  if (!ext || !/^[0-9a-f-]{36}$/i.test(chefId) || !/^[a-z]{1,20}$/.test(kind)) return null;
  return `${chefId}/${kind}-${randomBytes(9).toString("base64url")}.${ext}`;
}

export const publicUrl = (key: string) => `${MEDIA_ORIGIN}/${key}`;

/** True when a URL is one of this chef's photos on our media host. */
export function isOwnPhoto(url: unknown, chefId: string): url is string {
  return typeof url === "string" && url.startsWith(`${MEDIA_ORIGIN}/${chefId}/`) && !url.includes("..");
}

/** A link the browser or app can PUT one photo to, for 15 minutes. */
export function signedUpload(key: string, maxBytes = MAX_PHOTO_BYTES) {
  const e = Math.floor(Date.now() / 1000) + 15 * 60;
  const sig = createHmac("sha256", secret()).update(`PUT\n${key}\n${e}\n${maxBytes}`).digest("base64url");
  return {
    uploadUrl: `${MEDIA_ORIGIN}/s/${key}?e=${e}&n=${maxBytes}&sig=${sig}`,
    publicUrl: publicUrl(key),
  };
}

async function admin(path: string, init: RequestInit = {}) {
  return fetch(`${MEDIA_ORIGIN}/a/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(15_000),
  });
}

export async function deletePhoto(url: string) {
  if (!url.startsWith(`${MEDIA_ORIGIN}/`)) return;
  await admin(url.slice(MEDIA_ORIGIN.length + 1), { method: "DELETE" }).catch(() => undefined);
}

/** Deletes every photo under a chef's folder (account deletion). */
export async function deleteChefPhotos(chefId: string) {
  const res = await admin(`list?prefix=${encodeURIComponent(`${chefId}/`)}`);
  if (!res.ok) return;
  const { keys } = (await res.json()) as { keys: string[] };
  await Promise.all(keys.map((k) => admin(k, { method: "DELETE" }).catch(() => undefined)));
}
