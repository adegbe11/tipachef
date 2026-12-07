/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  compress: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      ],
    }];
  },
  async redirects() {
    // Old fabricated-author profile URLs -> editorial standards page.
    return [
      { source: "/team/:slug", destination: "/team", permanent: true },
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
  // www -> non-www redirect is handled in Vercel dashboard (Domains settings).
  // Do NOT add it here — Vercel already redirects tipachef.com traffic and a
  // code-level redirect on top creates a redirect loop (307 <-> 308).
};

export default nextConfig;
