/** @type {import('next').NextConfig} */
const nextConfig = {
  // Photos are served as stored: resizing on Cloudflare is a paid feature.
  images: { unoptimized: true },
  compress: true,
  poweredByHeader: false,
  async headers() {
    // Pages Cloudflare may keep at the edge (cf-worker.js reads CDN-Cache-Control).
    const edge = (source, seconds) => ({ source, headers: [{ key: "CDN-Cache-Control", value: `max-age=${seconds}` }] });
    return [
      edge("/chefs/:city", 3600),
      edge("/private-chef/:city", 3600),
      edge("/sitemap.xml", 86400),
      {
        source: "/(.*)",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
  async redirects() {
    // Old fabricated-author profile URLs -> editorial standards page.
    return [
      { source: "/team/:slug", destination: "/team", permanent: true },
      { source: "/og", destination: "/og.png", permanent: true },
      // One page per city. These five variants repeated the same city page
      // under different keywords; Google treats that pattern as doorway
      // pages, and in GSC they split impressions and sat at position 60 to 90.
      { source: "/personal-chef/:city", destination: "/private-chef/:city", permanent: true },
      { source: "/cheap-private-chef/:city", destination: "/private-chef/:city", permanent: true },
      { source: "/private-chef-for-two/:city", destination: "/private-chef/:city", permanent: true },
      { source: "/private-chef-for-birthday/:city", destination: "/private-chef/:city", permanent: true },
      { source: "/private-chef-for-dinner-party/:city", destination: "/private-chef/:city", permanent: true },
    ];
  },
  // www -> tipachef.com is handled in cf-worker.js.
};

export default nextConfig;
