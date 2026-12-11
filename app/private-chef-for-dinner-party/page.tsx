import type { Metadata } from "next";
import GuidePage, { type GuideData } from "@/components/GuidePage";

const TITLE = "Private Chef for a Dinner Party: Cost, Menus and How to Book";
const DESCRIPTION =
  "Hire a private chef for your dinner party, birthday or date night. They shop, cook and serve at your home, then clean up. Usually $75 to $200 per guest.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://tipachef.com/private-chef-for-dinner-party" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "https://tipachef.com/private-chef-for-dinner-party", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const d: GuideData = {
  slug: "private-chef-for-dinner-party",
  crumb: "Dinner party",
  eyebrow: "Dinner parties at home",
  h1: "Hire a private chef for your dinner party",
  intro:
    "A private chef turns your dining room into a restaurant for the night. They plan the menu with you, shop, cook in your kitchen, serve each course and leave the kitchen clean. You just enjoy your guests.",
  updated: "2026-12-07",
  coversLabel: "private chefs for dinner parties",
  answer: {
    q: "How much is a private chef for a dinner party?",
    a: "A private chef for a dinner party usually costs $75 to $200 per guest for three to five courses, including menu planning, shopping, cooking, serving and clean-up. A dinner for two costs $250 to $600 in total. Prices are higher in big cities and for premium menus.",
  },
  service: {
    name: "Private chef for dinner parties",
    type: "Private chef dinner party",
    description: "A private chef who plans, cooks and serves a dinner party in your home.",
  },
  prices: {
    title: "Dinner party prices",
    note: "Typical ranges, not quotes. Ask whether groceries, a server and clean-up are included. A tip of 15 to 20% for the chef is common.",
    items: [
      { label: "Date night for two", price: "$250 to $600 total", desc: "Three or four courses, cooked and served at home." },
      { label: "Dinner for 6 to 12", price: "$75 to $150 per guest", desc: "The most common dinner party size. Plated or family style." },
      { label: "Birthday or celebration", price: "$90 to $200 per guest", desc: "Tasting menus, a cake course and extra staff for bigger groups." },
    ],
  },
  sections: [
    {
      h: "What a dinner party chef does",
      p: [
        "Before the night, the chef asks about your guests, allergies and the food you love, then sends a menu. On the day, they arrive a few hours early with the groceries, cook in your kitchen, plate and serve each course, and clean up before they leave.",
        "Many chefs can bring a server for larger groups, pair wines, or cook a theme like Italian, Japanese or a barbecue.",
      ],
    },
    {
      h: "Private chef for a birthday",
      p: [
        "A chef at home makes a birthday feel special without booking a big restaurant table. Popular choices are a tasting menu, a family-style feast, or a hands-on dinner where the chef cooks in front of guests. Tell the chef about the cake or a favourite dish and they will build the menu around it.",
      ],
    },
    {
      h: "Private chef for a date night",
      p: [
        "For an anniversary or a proposal, a chef can cook a quiet dinner for two at home or in a rented villa. Most chefs have a minimum price, so a dinner for two often costs $250 to $600 in total.",
      ],
    },
    {
      h: "How to book a private chef for a dinner party",
      p: [
        "1. Pick your date and guest count, and note any allergies.",
        "2. Find a chef in your city and send a request.",
        "3. Agree the menu and price. You pay only once you are happy with it.",
        "4. On the night, the chef cooks, serves and cleans up.",
        "Book two to four weeks ahead, and longer for December and holiday weekends.",
      ],
    },
  ],
  faqs: [
    { q: "How far in advance should I book a dinner party chef?", a: "Two to four weeks is usually enough. For December, Valentine's Day and holiday weekends, book four to eight weeks ahead." },
    { q: "Does the private chef bring the food?", a: "Yes. The chef usually buys the groceries and brings them on the day. Most dinner party prices include groceries, but check first." },
    { q: "Do I need a big kitchen?", a: "No. A normal home kitchen with an oven and a stove is enough for most menus. Tell the chef what you have and they will plan around it." },
    { q: "Will the chef clean up after the dinner party?", a: "Most do. Clean-up of the kitchen and cooking equipment is normally included. Ask if you also want dishes and glasses washed." },
    { q: "Do you tip a private chef at a dinner party?", a: "Yes, 15 to 20% of the total is common unless a gratuity is already included. Tip any server separately." },
  ],
  links: [
    { href: "/private-chef", label: "Private chefs by city" },
    { href: "/private-chef-cost", label: "How much a private chef costs" },
    { href: "/personal-chef", label: "Personal chef services" },
    { href: "/private-chef-for-wedding", label: "Private chef for a wedding" },
    { href: "/tipping/do-you-tip-a-private-chef", label: "Do you tip a private chef?" },
  ],
  cta: { title: "Plan your dinner party", text: "Find a chef in your city, share your date and guest count, and get a menu and price.", href: "/private-chef", label: "Find a private chef" },
};

export default function DinnerPartyChefPage() {
  return <GuidePage d={d} />;
}
