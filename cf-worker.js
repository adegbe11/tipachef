// Cloudflare entry for tipachef.com (Next.js built by OpenNext).
// Public pages that send CDN-Cache-Control (city pages, the sitemap) are kept in
// Cloudflare's edge cache, so each one renders about once an hour, not per visit.
// @ts-ignore built by `opennextjs-cloudflare build`
import handler from "./.open-next/worker.js";

const edgeTtl = (res) => {
  const cdn = /max-age=(\d+)/.exec(res.headers.get("cdn-cache-control") || "");
  return cdn ? Number(cdn[1]) : 0;
};

export default {
  async fetch(request, env, ctx) {
    const { protocol, hostname, pathname, search } = new URL(request.url);
    // One address for Google: www and plain http go to https://tipachef.com
    if (hostname === "www.tipachef.com" || (protocol === "http:" && hostname === "tipachef.com")) {
      return Response.redirect(`https://tipachef.com${pathname}${search}`, 308);
    }
    // Signed-in visitors and anything but GET always get a fresh page.
    const cookie = request.headers.get("cookie") || "";
    if (request.method !== "GET" || cookie.includes("tac_session") || cookie.includes("tac_signed_in")) {
      return handler.fetch(request, env, ctx);
    }
    const cache = caches.default;
    // The key carries the deploy's version: a cached page points at its own build's files.
    const keyUrl = new URL(request.url);
    keyUrl.searchParams.set("__build", env.CF_VERSION_METADATA?.id || "dev");
    const key = new Request(keyUrl.toString(), { method: "GET" });
    const hit = await cache.match(key);
    if (hit) return forBrowser(hit);
    const res = await handler.fetch(request, env, ctx);
    const ttl = edgeTtl(res);
    if (res.status === 200 && ttl > 0 && !res.headers.has("set-cookie")) {
      const copy = new Response(res.clone().body, res);
      copy.headers.set("cache-control", `public, max-age=0, s-maxage=${ttl}`);
      ctx.waitUntil(cache.put(key, copy));
    }
    return forBrowser(res);
  },
};

/** Browsers always recheck pages, so a deploy reaches them on the next visit. */
function forBrowser(res) {
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const out = new Response(res.body, res);
  out.headers.set("cache-control", "no-cache");
  return out;
}
