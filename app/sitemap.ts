import { MetadataRoute } from "next";
import { many } from "@/lib/db";
import { LIVE_CHEF_SQL } from "@/lib/chef-live";
import { ALL_POSTS } from "@/lib/blog-index";
import { CITIES, CUISINES, TIP_GUIDES } from "@/lib/pseo-data";
import { WORLD_CITIES } from "@/lib/world-cities";
import { getAllLocationSlugs } from "@/lib/locations";
import { ALL_CITIES } from "@/lib/all-cities";
import { getIndexableCitySlugs } from "@/lib/city-seo";
import { getAllTippingSlugs, getTippingGuide } from "@/lib/tipping-guides";

// Fixed dates per content type, prevents Google ignoring lastModified
// when it sees every page stamped "today" on every deploy.
const LAUNCH          = new Date("2026-04-01"); // site launched
const PSEO_PUBLISHED  = new Date("2026-04-15"); // programmatic pages went live
const TERMS_UPDATED   = new Date("2026-05-01"); // last legal update
const GUIDES_UPDATED  = new Date("2026-12-07"); // cost, personal chef, dinner party guides

// Rendered live so new chefs appear; Cloudflare keeps it for a day.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://tipachef.com";

  // Static pages, use real meaningful dates, not new Date()
  const staticPages: MetadataRoute.Sitemap = [
    { url: base,                    lastModified: LAUNCH,        changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/private-chef`,  lastModified: PSEO_PUBLISHED, changeFrequency: "weekly", priority: 0.95 },
    { url: `${base}/tipping`,       lastModified: PSEO_PUBLISHED, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/private-chef-for-wedding`, lastModified: PSEO_PUBLISHED, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/private-chef-cost`, lastModified: GUIDES_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/personal-chef`, lastModified: GUIDES_UPDATED, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/private-chef-for-dinner-party`, lastModified: GUIDES_UPDATED, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/team`,          lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/for-chefs`,     lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/search`,        lastModified: LAUNCH,        changeFrequency: "daily",  priority: 0.9 },
    { url: `${base}/blog`,          lastModified: LAUNCH,        changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/chefs`,         lastModified: LAUNCH,        changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/tutorial`,      lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/about`,         lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/contact`,       lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/help`,          lastModified: LAUNCH,        changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/terms`,         lastModified: TERMS_UPDATED, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`,       lastModified: TERMS_UPDATED, changeFrequency: "yearly", priority: 0.3 },
  ];

  // ── Private-chef city pages.
  // Only INDEXABLE cities go in the sitemap: curated rich cities, Tier S
  // (population >= 1M) and cities with Search Console demand. The long-tail towns
  // render noindex,follow and are deliberately excluded so we don't spend
  // crawl budget on thin pages, they stay reachable via nearby-city links.
  const richSlugs = new Set<string>(
    getAllLocationSlugs().concat(WORLD_CITIES.map((c) => c.slug)),
  );
  const indexableSlugs = new Set<string>(
    getIndexableCitySlugs(ALL_CITIES).concat(Array.from(richSlugs)),
  );
  const privateChefCityPages: MetadataRoute.Sitemap = Array.from(indexableSlugs).map((slug) => ({
    url: `${base}/private-chef/${slug}`,
    lastModified: PSEO_PUBLISHED,
    changeFrequency: "weekly" as const,
    priority: richSlugs.has(slug) ? 0.88 : 0.7,
  }));

  // Blog post pages, use actual post date (already correct)
  const blogPages: MetadataRoute.Sitemap = ALL_POSTS.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  // Dynamic chef profile pages, use real DB updated_at
  let chefPages: MetadataRoute.Sitemap = [];
  try {
    const chefs = await many<{ slug: string; updated_at: Date | null }>(
      `select slug, updated_at from chefs where slug is not null and ${LIVE_CHEF_SQL} order by created_at desc`);

    if (chefs) {
      chefPages = chefs.map((chef) => ({
        url: `${base}/${chef.slug}`,
        lastModified: chef.updated_at ? new Date(chef.updated_at) : LAUNCH,
        changeFrequency: "weekly" as const,
        priority: 0.85,
      }));
    }
  } catch {
    // If DB is unavailable during build, skip chef pages
  }

  // Programmatic city pages, content is static, fixed date
  const cityPages: MetadataRoute.Sitemap = Object.values(CITIES).map((city) => ({
    url: `${base}/chefs/${city.slug}`,
    lastModified: PSEO_PUBLISHED,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  // Programmatic cuisine pages
  const cuisinePages: MetadataRoute.Sitemap = Object.values(CUISINES).map((cuisine) => ({
    url: `${base}/cuisine/${cuisine.slug}`,
    lastModified: PSEO_PUBLISHED,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  // Programmatic tip guide pages
  const tipGuidePages: MetadataRoute.Sitemap = Object.values(TIP_GUIDES).map((guide) => ({
    url: `${base}/tip-guide/${guide.slug}`,
    lastModified: PSEO_PUBLISHED,
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  // The cheap, birthday, dinner party, personal and for-two city variants
  // now redirect to /private-chef/<city> (next.config redirects).

  // Tipping-guide cluster (do you tip / how much to tip a [type] chef)
  const tippingPages: MetadataRoute.Sitemap = getAllTippingSlugs().map((slug) => ({
    url: `${base}/tipping/${slug}`,
    lastModified: getTippingGuide(slug)?.updated ? new Date(getTippingGuide(slug)!.updated!) : PSEO_PUBLISHED,
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  const all: MetadataRoute.Sitemap = [
    ...staticPages,
    ...tippingPages,
    ...blogPages,
    ...chefPages,
    ...cityPages,
    ...cuisinePages,
    ...tipGuidePages,
    ...privateChefCityPages,
  ];

  // Hard safety cap. Google drops sitemaps over 50,000 URLs silently; we want
  // a build-time failure instead so we know to shard into multiple sitemaps.
  if (all.length > 50000) {
    throw new Error(
      `Sitemap has ${all.length} URLs, over Google's 50,000 cap. Shard via generateSitemaps().`,
    );
  }

  return all;
}
