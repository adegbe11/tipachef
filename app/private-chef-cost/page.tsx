import type { Metadata } from "next";
import GuidePage, { type GuideData } from "@/components/GuidePage";
import { WORLD_CITIES_BY_SLUG } from "@/lib/world-cities";
import { getCity } from "@/lib/all-cities";

const TITLE = "How Much Does a Private Chef Cost? 2026 Prices and Rates";
const DESCRIPTION =
  "A private chef costs about $75 to $200 per guest for a dinner, $200 to $500 a week for meal prep, and $60,000 to $150,000 a year full time. Prices by city.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://tipachef.com/private-chef-cost" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "https://tipachef.com/private-chef-cost", type: "article" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// Starting price per guest, the same figure each city page shows.
const CITIES: [string, string][] = [
  ["new-york", "New York"], ["los-angeles", "Los Angeles"], ["miami", "Miami"], ["london", "London"],
  ["paris", "Paris"], ["dubai", "Dubai"], ["sydney", "Sydney"], ["melbourne", "Melbourne"],
  ["toronto", "Toronto"], ["singapore", "Singapore"], ["dublin", "Dublin"], ["auckland", "Auckland"],
  ["johannesburg", "Johannesburg"], ["mexico-city", "Mexico City"], ["lagos", "Lagos"], ["mumbai", "Mumbai"],
];

function rows() {
  return CITIES.flatMap(([slug, name]) => {
    const from = WORLD_CITIES_BY_SLUG[slug]?.priceFrom ?? getCity(slug)?.priceFrom;
    if (!from) return [];
    return [{
      cells: [name, `US$${from}`, `US$${from * 8} to US$${from * 18}`],
      href: `/private-chef/${slug}`,
    }];
  });
}

const d: GuideData = {
  slug: "private-chef-cost",
  crumb: "Cost",
  eyebrow: "Private chef prices",
  h1: "How much does a private chef cost?",
  intro:
    "What you pay depends on how many people you feed, how often, and where you live. Here are typical prices for a one-off dinner, weekly meal prep, a holiday chef and a full-time chef, with starting prices for major cities.",
  updated: "2026-12-07",
  coversLabel: "private chef prices",
  answer: {
    q: "How much does a private chef cost?",
    a: "A private chef usually costs $75 to $200 per guest for a dinner party, $250 to $600 in total for a dinner for two, $200 to $500 per week for meal prep plus groceries, and $60,000 to $150,000 a year for a full-time chef. Big cities and holiday areas cost more.",
  },
  prices: {
    title: "Private chef prices at a glance",
    note: "These are typical ranges in the US, UK, Canada and Australia, not quotes. Always ask whether groceries, travel, service staff and clean-up are included. A tip of 15 to 20% is common on top.",
    items: [
      { label: "Dinner party", price: "$75 to $200 per guest", desc: "Menu planning, shopping, cooking at your home, serving and clean-up." },
      { label: "Dinner for two", price: "$250 to $600 total", desc: "Most chefs have a minimum, so a dinner for two costs more per person." },
      { label: "Weekly meal prep", price: "$200 to $500 a week", desc: "Several meals cooked in your kitchen for the week. Groceries are extra." },
      { label: "Holiday or villa chef", price: "$300 to $800 a day", desc: "Breakfast, lunch and dinner for a group. Groceries are usually extra." },
      { label: "Full-time chef", price: "$60,000 to $150,000 a year", desc: "A salaried chef for one household, often with set hours and days off." },
    ],
  },
  sections: [
    {
      h: "What changes the price",
      p: [
        "Guest count matters most. Many chefs charge per guest with a minimum spend, so small groups pay more per person. The menu comes next: more courses, premium ingredients like wagyu or lobster, and dishes that need a lot of prep all add to the bill.",
        "Location makes a big difference. A chef in New York, London or Dubai often charges twice what a chef in a smaller city charges for the same dinner. Holiday spots in peak season cost more too.",
        "Finally, check what is included. One chef's price may cover groceries, a server and clean-up, while another's covers cooking only.",
      ],
    },
    {
      h: "How much is a private chef for a dinner for two?",
      p: [
        "Expect $250 to $600 in total for a three or four course dinner for two, including groceries. Most chefs have a minimum booking, so the per-person price is higher than for a group. A date night with wine pairing or a tasting menu can cost more.",
      ],
    },
    {
      h: "How much does it cost to have a chef meal prep for you?",
      p: [
        "A personal chef who cooks a week of meals in your kitchen usually charges $200 to $500 per session, plus the cost of groceries. A typical session covers four or five dinners for two to four people, packed and labelled in your fridge. Larger families and special diets cost more.",
      ],
    },
    {
      h: "How much is a full-time private chef?",
      p: [
        "A full-time private chef for one household usually earns $60,000 to $150,000 a year, depending on experience, city and hours. For a month of full-time cooking, families often pay $5,000 to $12,000 plus groceries. Live-in roles and chefs who travel with the family are at the top of the range.",
      ],
    },
    {
      h: "Is a private chef worth it?",
      p: [
        "For a group dinner, a private chef often costs about the same as a good restaurant once you add drinks, tips and travel, and you stay at home. For weekly meal prep, it can cost less than ordering takeaway every night. It is a luxury for daily cooking, but often good value for special nights and busy weeks.",
      ],
    },
  ],
  table: {
    caption: "Starting prices by city",
    head: ["City", "From, per guest", "Dinner for 8 (estimate)"],
    rows: rows(),
  },
  faqs: [
    { q: "How much does a private chef cost per hour?", a: "Most private chefs price by the event or per guest, not by the hour. Those who do charge hourly often ask $50 to $100 per hour, plus groceries." },
    { q: "Are groceries included in the price of a private chef?", a: "Sometimes. Per-guest dinner prices often include groceries, while meal prep and holiday chef prices usually do not. Ask before you book." },
    { q: "What is the cheapest way to hire a private chef?", a: "Book a smaller menu with fewer courses, pick seasonal ingredients, invite more guests to spread the minimum, or choose a chef who is starting out. Weekday dinners are often cheaper than Saturdays." },
    { q: "How much do you tip a private chef?", a: "15 to 20% of the total is common, unless a service charge is already included." },
    { q: "Is a personal chef cheaper than a private chef?", a: "Usually. A personal chef who cooks meals for the week costs less per meal than a private chef who cooks and serves a dinner party." },
  ],
  links: [
    { href: "/private-chef", label: "Private chefs by city" },
    { href: "/personal-chef", label: "Personal chef services" },
    { href: "/private-chef-for-dinner-party", label: "Private chef for a dinner party" },
    { href: "/private-chef-for-wedding", label: "Private chef for a wedding" },
    { href: "/tipping/how-much-to-tip-a-private-chef", label: "How much to tip a private chef" },
  ],
  cta: { title: "Get a price from a chef", text: "Find a private chef, tell them the date and guest count, and they will send you a price.", href: "/private-chef", label: "Find a private chef" },
};

export default function PrivateChefCostPage() {
  return <GuidePage d={d} />;
}
