import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { many, one } from "@/lib/db";
import ChefProfileView, { type ChefViewData } from "@/components/ChefProfileView";
import TipSuccessToast from "@/components/TipSuccessToast";
import { jsonLd as safeJsonLd } from "@/lib/json-ld";
import { isDeletedChef } from "@/lib/chef-live";

// Always fresh: a chef's edits and new tips show at once.
export const dynamic = "force-dynamic";

/* ─── Static demo chef data ─────────────────────────────────────────────── */
const DEMO_CHEFS: Record<string, ChefViewData> = {
  "marco-esposito": {
    name:        "Marco Esposito",
    slug:        "marco-esposito",
    role:        "Head Chef",
    restaurant:  "Osteria del Fuoco",
    location:    "Rome, Italy",
    flag:        "🇮🇹",
    hook:        "I grew up watching my nonna fold pasta by hand every Sunday. Thirty years later I am still trying to make something as honest as that.",
    photo:       "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=600&auto=format&q=85",
    cover:       "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1400&auto=format&q=80",
    tips:        8_240,
    supporters:  312,
    years:       14,
    specialties: ["Pasta fresca", "Risotto nero", "Bistecca fiorentina", "Tiramisu"],
    wall: [
      { name: "Sofia R.", amount: 25, message: "That carbonara made me cry. Nothing will ever compare.",     time: "2h ago", avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&auto=format&q=80" },
      { name: "Table 12", amount: 15, message: "Every single bite was a memory I will carry forever.",      time: "5h ago" },
      { name: "Anonymous", amount: 50, message: "Best meal of my life. Thank you Marco.",                    time: "1d ago" },
      { name: "James W.", amount: 20, message: "Flew to Rome for this. Worth every euro.",                  time: "2d ago", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&q=80" },
      { name: "Chiara M.", amount: 10, message: "My kids asked to come back before we left the restaurant.", time: "3d ago", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&auto=format&q=80" },
    ],
    isDemo: true,
  },
  "dimitri-kostas": {
    name:        "Dimitri Kostas",
    slug:        "dimitri-kostas",
    role:        "Head Chef",
    restaurant:  "Kuzina",
    location:    "Athens, Greece",
    flag:        "🇬🇷",
    hook:        "Greek food is not just ingredients. It is light, salt air, and the sound of someone you love laughing at the table.",
    photo:       "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?w=600&auto=format&q=85",
    cover:       "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1400&auto=format&q=80",
    tips:        6_180,
    supporters:  247,
    years:       11,
    specialties: ["Grilled octopus", "Moussaka", "Fresh mezze", "Loukoumades"],
    wall: [
      { name: "Andreas K.", amount: 20, message: "Took me straight back to Santorini. Unreal.",               time: "1h ago", avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&auto=format&q=80" },
      { name: "Maria T.",  amount: 10, message: "The lamb was extraordinary. I dream about it still.",        time: "4h ago", avatar: "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=100&auto=format&q=80" },
      { name: "Table 8",   amount: 35, message: "We already booked next week before the dessert arrived.",    time: "1d ago" },
      { name: "Nikos P.",  amount: 15, message: "Best mezze I have had outside of my yiayia's kitchen.",     time: "2d ago", avatar: "https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=100&auto=format&q=80" },
    ],
    isDemo: true,
  },
  "pierre-laurent": {
    name:        "Pierre Laurent",
    slug:        "pierre-laurent",
    role:        "Executive Chef",
    restaurant:  "Le Comptoir",
    location:    "Paris, France",
    flag:        "🇫🇷",
    hook:        "Cooking is the only art form where you must destroy the work to truly appreciate it. I find that beautiful.",
    photo:       "https://images.unsplash.com/photo-1566554273541-37a9ca77b91f?w=600&auto=format&q=85",
    cover:       "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1400&auto=format&q=80",
    tips:        4_970,
    supporters:  189,
    years:       18,
    specialties: ["Duck confit", "Soufflé au chocolat", "Bouillabaisse", "Crème brûlée"],
    wall: [
      { name: "Amélie D.", amount: 30, message: "Pierre, vous êtes un génie. This soufflé is immortal.",      time: "3h ago", avatar: "https://images.unsplash.com/photo-1547425260-76bcadfb4f2c?w=100&auto=format&q=80" },
      { name: "Table 3",   amount: 20, message: "That soufflé was worth the three-hour flight from London.",  time: "6h ago" },
      { name: "Anonymous", amount: 15, message: "Paris will always taste like your food to me.",              time: "1d ago" },
      { name: "Laurent B.", amount: 40, message: "Michelin stars are not enough. You deserve a constellation.", time: "3d ago", avatar: "https://images.unsplash.com/photo-1463453091185-61582044d556?w=100&auto=format&q=80" },
    ],
    isDemo: true,
  },
};

/* ─── Metadata ───────────────────────────────────────────────────────────── */
export async function generateMetadata(
  { params }: { params: { slug: string } }
): Promise<Metadata> {
  const demo = DEMO_CHEFS[params.slug];
  if (demo) {
    const title = `Tip ${demo.name}, ${demo.role} at ${demo.restaurant} | Tip a Chef`;
    const description = `Support ${demo.name}'s craft. Send a direct tip to ${demo.role} at ${demo.restaurant} in ${demo.location}, no app, just genuine appreciation.`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: `https://tipachef.com/${demo.slug}`,
        images: demo.photo ? [{ url: demo.photo, width: 600, height: 800, alt: demo.name }] : [],
        type: "profile",
      },
      twitter: {
        card: "summary",
        title,
        description,
        images: demo.photo ? [demo.photo] : [],
      },
      alternates: { canonical: `https://tipachef.com/${demo.slug}` },
      // Example pages for the site's own screenshots, not real chefs.
      robots: { index: false, follow: true },
    };
  }

  const data = await one<{ name: string | null; bio: string | null; role: string | null; image_url: string | null }>(
    "select name, bio, role, image_url from chefs where slug = $1", [params.slug.toLowerCase()]);

  if (!data || isDeletedChef(data)) return { title: "Chef Not Found, Tip a Chef", robots: { index: false } };

  const name       = data.name || params.slug;
  const role       = data.role || "Chef";
  const restaurant = data.bio  || "";
  const venue      = restaurant ? ` at ${restaurant}` : "";
  const title      = `Tip ${name}, ${role}${venue} | Tip a Chef`;
  const description = `Send a direct tip to ${name}, ${role}${venue}. No app needed, tip in seconds and leave a personal note on Tip a Chef.`;
  const image      = data.image_url || "/og.png";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://tipachef.com/${params.slug}`,
      images: [{ url: image, width: 400, height: 400, alt: `${name}, Tip a Chef` }],
      type: "profile",
    },
    twitter: { card: "summary", title, description, images: [image] },
    alternates: { canonical: `https://tipachef.com/${params.slug}` },
  };
}

/* ─── DB interfaces ──────────────────────────────────────────────────────── */
interface ChefRow {
  id: string;
  currency?: string | null;
  verified?: boolean | null;
  slug: string;
  name: string | null;
  role: string | null;
  hook: string | null;
  image_url: string | null;
  cover_url: string | null;
  bio: string | null;          // mapped to restaurant
  city: string | null;         // slug e.g. "new-york"
  cuisines: string | null;     // comma-separated e.g. "Italian, French"
  goal_label: string | null;
  goal_target: number;
  goal_current: number;
  available_for_hire?: boolean | null;
}

/** Convert a city slug "new-york" → "New York" */
function citySlugToDisplay(slug: string | null): string {
  if (!slug) return "";
  return slug
    .split("-")
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

interface TipRow {
  id: string;
  amount_cents: number;
  message: string | null;
  tipper_name: string | null;
  created_at: string | Date;
}

interface PostRow {
  id: string;
  title: string;
  body: string | null;
  post_type: string;
  ingredients: string | null;
  prep_time: string | null;
  cook_time: string | null;
  servings: string | null;
  created_at: string | Date;
}

function timeAgo(dateStr: string | Date) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/* ─── Person schema helper ───────────────────────────────────────────────── */
function buildPersonSchema(chef: ChefViewData) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: chef.name,
    jobTitle: chef.role,
    url: `https://tipachef.com/${chef.slug}`,
    image: chef.photo,
    ...(chef.restaurant ? {
      worksFor: {
        "@type": "FoodEstablishment",
        name: chef.restaurant,
        ...(chef.location ? { address: { "@type": "PostalAddress", addressLocality: chef.location } } : {}),
      },
    } : {}),
  };
}

/* ─── Page ───────────────────────────────────────────────────────────────── */
export default async function ChefProfile({ params }: { params: { slug: string } }) {

  /* ── Real chef from the database, always checked first so real chefs take
        precedence over demo slugs. Demo is fallback only. ── */
  const raw = (await one(
    `select id, currency, verified, slug, name, role, hook, image_url, cover_url, bio, city, cuisines,
            goal_label, goal_target, goal_current, available_for_hire
       from chefs where slug = $1`, [params.slug.toLowerCase()])) as ChefRow | null;

  if (raw && isDeletedChef(raw)) notFound();

  /* ── Real chef found, render them (takes precedence over demo slugs) ── */
  if (raw) {
    const row = raw;

    const [tips, postsData] = await Promise.all([
      many(
        `select id, amount_cents, message, tipper_name, created_at from tips
          where chef_id = $1 and message is not null order by created_at desc limit 10`, [row.id]),
      many(
        `select id, title, body, post_type, ingredients, prep_time, cook_time, servings, created_at from posts
          where chef_id = $1 and is_public = true order by created_at desc limit 20`, [row.id]),
    ]);

    const posts = (postsData as PostRow[]).map((p) => ({
      id:          p.id,
      title:       p.title,
      body:        p.body,
      post_type:   p.post_type,
      ingredients: p.ingredients,
      prep_time:   p.prep_time,
      cook_time:   p.cook_time,
      servings:    p.servings,
      created_at:  new Date(p.created_at).toISOString(),
    }));

    const wall: ChefViewData["wall"] = (tips as TipRow[]).map((t) => ({
      name:    t.tipper_name ?? "Anonymous",
      amount:  Math.round(t.amount_cents / 100),
      message: t.message ?? "",
      time:    timeAgo(t.created_at),
    }));

    const cityDisplay   = citySlugToDisplay(row.city);
    const specialties   = row.cuisines
      ? row.cuisines.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    const viewData: ChefViewData = {
      name:        row.name        ?? row.slug,
      slug:        row.slug,
      role:        row.role        ?? "Chef",
      restaurant:  row.bio         ?? "",
      location:    cityDisplay,
      flag:        cityDisplay ? "📍" : "",
      hook:        row.hook        ?? "",
      photo:       row.image_url   || null,  // null means "show initials fallback"
      cover:       row.cover_url   || null,  // null means "show gradient only"
      tips:        row.goal_current ?? 0,
      supporters:  0,
      years:       0,
      specialties,
      wall,
      posts,
      isDemo:      false,
      goalLabel:   row.goal_label,
      goalTarget:  row.goal_target,
      goalCurrent: row.goal_current,
      currency:    typeof row.currency === "string" ? row.currency : "EUR",
      verified:    row.verified === true,
      id:          row.id,
      hireOpen:    row.available_for_hire === true,
    };

    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(buildPersonSchema(viewData)) }} />
        <Suspense fallback={null}><TipSuccessToast slug={row.slug} /></Suspense>
        <ChefProfileView chef={viewData} />
      </>
    );
  }

  /* ── Fall back to demo chef (only if no real chef has this slug) ── */
  const demo = DEMO_CHEFS[params.slug];
  if (demo) {
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(buildPersonSchema(demo)) }} />
        <Suspense fallback={null}><TipSuccessToast slug={params.slug.toLowerCase()} /></Suspense>
        <ChefProfileView chef={demo} />
      </>
    );
  }

  /* ── Nothing found ── */
  notFound();
}
