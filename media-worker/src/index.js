/**
 * Tip a Chef photos on Cloudflare R2 (replaces Supabase Storage, 2026-12-11).
 *
 *   GET  /<key>          public: chef portraits, covers, gallery, post and extra pictures
 *   PUT  /s/<key>?...    signed upload from a browser or the app. HMAC-SHA256 with
 *                        MEDIA_SECRET over "PUT\nkey\nexpires\nmaxBytes".
 *   PUT  /a/<key>        server upload. Bearer MEDIA_SECRET.
 *   DELETE /a/<key>      server delete. Bearer MEDIA_SECRET.
 *   GET  /a/list?prefix= server listing. Bearer MEDIA_SECRET.
 *
 * Keys look like "<chef uuid>/avatar-<random>.jpg".
 */

const enc = new TextEncoder();
const KEY = /^[A-Za-z0-9_\-./]{1,300}$/;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/avif"]);

function okKey(key) {
  return KEY.test(key) && !key.startsWith("/") && !key.split("/").some((p) => p === "" || p === "." || p === "..");
}

function b64url(buffer) {
  let s = "";
  for (const b of new Uint8Array(buffer)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret, message) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", k, enc.encode(message)));
}

function same(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });

async function store(env, key, request, maxBytes) {
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES.has(type)) return json({ error: "Only photos can be uploaded." }, 415);
  const length = Number(request.headers.get("content-length") || "0");
  if (length > maxBytes) return json({ error: "That photo is too large." }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > maxBytes) return json({ error: "That photo is too large." }, 413);
  await env.MEDIA.put(key, body, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
  return json({ ok: true, key });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const path = decodeURIComponent(url.pathname.slice(1));

    // Server API
    if (path.startsWith("a/")) {
      const auth = request.headers.get("authorization") || "";
      if (!env.MEDIA_SECRET || !same(auth, `Bearer ${env.MEDIA_SECRET}`)) return json({ error: "forbidden" }, 403);
      if (path === "a/list" && request.method === "GET") {
        const prefix = url.searchParams.get("prefix") || "";
        const listed = await env.MEDIA.list({ prefix, limit: 1000 });
        return json({ keys: listed.objects.map((o) => o.key) });
      }
      const key = path.slice(2);
      if (!okKey(key)) return json({ error: "bad key" }, 400);
      if (request.method === "PUT") return store(env, key, request, 20 * 1024 * 1024);
      if (request.method === "DELETE") {
        await env.MEDIA.delete(key);
        return json({ ok: true });
      }
      return json({ error: "method" }, 405);
    }

    // Signed upload
    if (path.startsWith("s/")) {
      const key = path.slice(2);
      if (request.method !== "PUT" || !okKey(key)) return json({ error: "bad request" }, 400);
      const e = Number(url.searchParams.get("e"));
      const n = Number(url.searchParams.get("n"));
      const sig = url.searchParams.get("sig") || "";
      if (!Number.isSafeInteger(e) || e < Date.now() / 1000 || !Number.isSafeInteger(n)) return json({ error: "expired" }, 403);
      if (!same(sig, await hmac(env.MEDIA_SECRET, `PUT\n${key}\n${e}\n${n}`))) return json({ error: "forbidden" }, 403);
      if (await env.MEDIA.head(key)) return json({ error: "exists" }, 409);
      return store(env, key, request, n);
    }

    // Public photos
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method" }, 405);
    if (!okKey(path)) return new Response("Not found", { status: 404 });
    const object = await env.MEDIA.get(path);
    if (!object) return new Response("Not found", { status: 404 });
    const headers = new Headers(CORS);
    object.writeHttpMetadata(headers);
    headers.set("ETag", object.httpEtag);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(request.method === "HEAD" ? null : object.body, { headers });
  },
};
