import type { Metadata } from "next";
import GuidePage, { type GuideData } from "@/components/GuidePage";

const TITLE = "Personal Chef Services: Hire a Personal Chef Near You";
const DESCRIPTION =
  "Hire a personal chef for weekly meal prep, special diets or a night off. What a personal chef does, what it costs, and how to find one near you.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://tipachef.com/personal-chef" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "https://tipachef.com/personal-chef", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const d: GuideData = {
  slug: "personal-chef",
  crumb: "Personal chef",
  eyebrow: "Personal chef services",
  h1: "Hire a personal chef",
  intro:
    "A personal chef cooks in your kitchen so you do not have to. Most people hire one for weekly meal prep, a special diet, or a busy season. Here is what they do, what it costs and how to find one near you.",
  updated: "2026-12-07",
  coversLabel: "personal chef services",
  answer: {
    q: "What does a personal chef do?",
    a: "A personal chef plans meals with you, buys the groceries, cooks in your kitchen, then packs and labels the food and cleans up. Most cook a week of meals in one visit. Weekly meal prep usually costs $200 to $500 per visit plus groceries.",
  },
  service: {
    name: "Personal chef services",
    type: "Personal chef",
    description: "Weekly meal prep, special diet cooking and in-home meals by an independent personal chef.",
  },
  prices: {
    title: "Personal chef services and prices",
    note: "Typical ranges in the US, UK, Canada and Australia. Groceries are usually extra for meal prep. See the full private chef cost guide for more detail.",
    items: [
      { label: "Weekly meal prep", price: "$200 to $500 a visit", desc: "Four or five dinners for the week, cooked in your kitchen and stored in your fridge." },
      { label: "Special diets", price: "From $250 a visit", desc: "Keto, vegan, gluten-free, diabetic, post-surgery or allergy-safe cooking." },
      { label: "Personal chef for a day", price: "$300 to $800 a day", desc: "All meals for one day, for a family, guests or a celebration." },
      { label: "Full-time personal chef", price: "$60,000 to $150,000 a year", desc: "A chef who cooks for one household most days of the week." },
    ],
  },
  sections: [
    {
      h: "Personal chef vs private chef",
      p: [
        "People use the two words for the same job, but there is a common difference. A personal chef usually cooks for several clients, visiting each home once or twice a week to prepare meals ahead. A private chef usually works for one household or cooks and serves a single event, like a dinner party.",
        "If you want healthy meals ready in the fridge every week, you want a personal chef. If you want someone to cook and serve a dinner tonight, you want a private chef. Many chefs on Tip a Chef do both.",
      ],
    },
    {
      h: "How a personal chef works, step by step",
      p: [
        "1. You talk through what you like, what you avoid and how many people eat at home.",
        "2. The chef sends a menu for the week. You change anything you want.",
        "3. On cooking day, the chef shops, cooks in your kitchen and cleans up after.",
        "4. Meals are packed and labelled with heating instructions. You eat well all week.",
      ],
    },
    {
      h: "Who hires a personal chef?",
      p: [
        "Busy families and couples who work long hours. People on a medical or special diet. New parents. Older people who want help with cooking at home. Athletes who need set meals. And anyone who wants to stop ordering takeaway every night.",
      ],
    },
    {
      h: "How to find a personal chef near you",
      p: [
        "Search by city to see chefs who work in your area, read their profiles and send a request with your dates and needs. Ask about their experience with your diet, what is included in the price and whether they bring their own equipment. A short trial week is a good way to start.",
      ],
    },
  ],
  faqs: [
    { q: "How much does a personal chef cost?", a: "Most personal chefs charge $200 to $500 per visit for weekly meal prep, plus groceries. A full-time personal chef costs $60,000 to $150,000 a year." },
    { q: "Is hiring a personal chef worth it?", a: "For many busy households, yes. Weekly meal prep can cost about the same as ordering takeaway most nights, with healthier food and no cooking." },
    { q: "Can I hire a personal chef for one day?", a: "Yes. Many personal chefs will cook for a single day, for example for a family visit or a celebration. Expect $300 to $800 for the day plus groceries." },
    { q: "Do personal chefs bring their own groceries?", a: "They buy the groceries for you, and you pay for them on top of the chef fee. Some include groceries in a flat price, so ask first." },
    { q: "Do you tip a personal chef?", a: "Tipping is not required for a regular weekly chef, but 10 to 20% or a holiday bonus is a kind way to say thank you." },
    { q: "What is a personal cook?", a: "A personal cook is another name for a personal chef: someone who cooks meals for you at home." },
  ],
  links: [
    { href: "/private-chef", label: "Private chefs by city" },
    { href: "/private-chef-cost", label: "How much a private chef costs" },
    { href: "/private-chef-for-dinner-party", label: "Private chef for a dinner party" },
    { href: "/tipping/how-much-to-tip-a-personal-chef", label: "How much to tip a personal chef" },
  ],
  cta: { title: "Find a personal chef near you", text: "See chefs in your city and send a request with your dates and what you like to eat.", href: "/private-chef", label: "Find a personal chef" },
};

export default function PersonalChefPage() {
  return <GuidePage d={d} />;
}
