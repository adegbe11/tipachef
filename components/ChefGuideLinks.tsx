import Link from "next/link";

// Links from city and hub pages to the evergreen guides, so search engines
// and readers can reach them from every private chef page.
const GUIDES = [
  { href: "/private-chef-cost", label: "How much a private chef costs" },
  { href: "/personal-chef", label: "Personal chef services" },
  { href: "/private-chef-for-dinner-party", label: "Private chef for a dinner party" },
  { href: "/private-chef-for-wedding", label: "Private chef for a wedding" },
  { href: "/tipping/how-much-to-tip-a-private-chef", label: "How much to tip a private chef" },
];

export default function ChefGuideLinks({ place }: { place?: string }) {
  return (
    <section style={{ padding: "48px 20px 0" }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <h2 style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontSize: "clamp(1.5rem, 3.2vw, 2.1rem)", fontWeight: 500, color: "#111111", letterSpacing: "-0.02em", margin: "0 0 16px" }}>
          {place ? `Planning a private chef in ${place}` : "Private chef guides"}
        </h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          {GUIDES.map((g) => (
            <Link key={g.href} href={g.href} style={{ background: "#ffffff", border: "1px solid #e3e3e3", borderRadius: "100px", padding: "10px 18px", textDecoration: "none", fontFamily: "-apple-system, system-ui", fontSize: "14px", color: "#333333" }}>
              {g.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
