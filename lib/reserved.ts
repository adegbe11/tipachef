/**
 * Handles a chef cannot take: tipachef.com/<handle> would be shadowed by a
 * site page. Mirrors chefs_slug_not_reserved in migration-launch.sql and
 * RESERVED in the app's lib/auth.ts.
 */
export const RESERVED_SLUGS = new Set([
  'about', 'admin', 'api', 'app', 'app-return', 'auth', 'blog', 'cheap-private-chef', 'chef', 'chefs', 'contact', 'cuisine', 'dashboard', 'embed', 'for-chefs', 'forgot-password', 'help', 'login', 'logout', 'og', 'onboarding', 'pay', 'personal-chef', 'privacy', 'private-chef', 'private-chef-for-birthday', 'private-chef-for-dinner-party', 'private-chef-for-two', 'private-chef-for-wedding', 'qr', 'reset-password', 'robots.txt', 'search', 'settings', 'signin', 'signup', 'sitemap.xml', 'support', 'team', 'terms', 'tip', 'tip-guide', 'tipachef', 'tipping', 'tips', 'tutorial', 'www',
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase()) || slug.startsWith("private-chef") || slug.startsWith("cheap-private-chef");
}
