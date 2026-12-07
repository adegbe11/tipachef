import Link from "next/link";

// Sitewide internal-link hub. Every page renders this, so these links spread
// crawl paths and ranking authority to the key SEO pages from all 35k+ URLs.
const LINK_COLUMNS: { heading: string; links: { label: string; href: string }[] }[] = [
  {
    heading: "Private chefs",
    links: [
      { label: "Hire a private chef",        href: "/private-chef" },
      { label: "Private chef cost",           href: "/private-chef-cost" },
      { label: "Personal chef",               href: "/personal-chef" },
      { label: "Dinner party chef",           href: "/private-chef-for-dinner-party" },
      { label: "Private chef for a wedding",  href: "/private-chef-for-wedding" },
      { label: "Find a chef to tip",          href: "/search" },
      { label: "How it works",                href: "/tutorial" },
    ],
  },
  {
    heading: "Top cities",
    links: [
      { label: "Private chef in London",      href: "/private-chef/london" },
      { label: "Private chef in New York",    href: "/private-chef/new-york" },
      { label: "Private chef in Paris",       href: "/private-chef/paris" },
      { label: "Private chef in Dubai",       href: "/private-chef/dubai" },
      { label: "Private chef in Los Angeles", href: "/private-chef/los-angeles" },
      { label: "Private chef in Sydney",      href: "/private-chef/sydney" },
    ],
  },
  {
    heading: "Tipping guides",
    links: [
      { label: "Do you tip a private chef?",      href: "/tipping/do-you-tip-a-private-chef" },
      { label: "How much to tip a hibachi chef?", href: "/tipping/how-much-to-tip-a-hibachi-chef" },
      { label: "Do you tip a sushi chef?",        href: "/tipping/do-you-tip-a-sushi-chef" },
      { label: "Do chefs get tips?",              href: "/tipping/do-chefs-get-tips" },
      { label: "All tipping guides",              href: "/tipping" },
    ],
  },
  {
    heading: "Who we serve",
    links: [
      { label: "Restaurant chefs",   href: "/for-chefs" },
      { label: "Private chefs",      href: "/private-chef" },
      { label: "Pastry chefs",       href: "/cuisine/pastry" },
      { label: "Caterers",           href: "/for-chefs" },
      { label: "Food trucks",        href: "/for-chefs" },
      { label: "Cooking instructors", href: "/for-chefs" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About",        href: "/about" },
      { label: "For chefs",    href: "/for-chefs" },
      { label: "Blog",         href: "/blog" },
      { label: "Editorial team", href: "/team" },
      { label: "Help",         href: "/help" },
      { label: "Contact",      href: "/contact" },
      { label: "Sign in",      href: "/login" },
    ],
  },
];

const BOTTOM_LINKS = [
  { label: "Instagram",   href: "https://instagram.com/tipachef" },
  { label: "X (Twitter)", href: "https://twitter.com/tipachef"   },
  { label: "Privacy",     href: "/privacy"                       },
  { label: "Terms",       href: "/terms"                         },
];

/**
 * Trust row.
 *
 * Competitors put SOC 2 and PCI DSS badges here. We hold neither, so claiming
 * them would be a lie. What is true is that Stripe handles every payment and
 * card details never touch our servers, which is the thing those badges are
 * standing in for anyway.
 */
const TRUST = [
  { label: "Payments by Stripe", detail: "Card details never touch our servers" },
  { label: "95% to the chef",    detail: "Of every tip" },
  { label: "Free to join",       detail: "No subscription, no listing fee" },
];

export default function Footer() {
  return (
    <footer
      style={{ background:"#080706", borderTop:"2px solid rgba(201,169,110,0.12)", overflow:"hidden" }}
    >
      {/* ── Internal-link hub ── */}
      <div className="px-5 pt-14 pb-8" style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
            gap: "32px",
          }}
        >
          {LINK_COLUMNS.map((col) => (
            <div key={col.heading}>
              <p
                style={{
                  fontFamily: "-apple-system, system-ui",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#C9A96E",
                  margin: "0 0 14px",
                }}
              >
                {col.heading}
              </p>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="hover:text-ember transition-colors duration-200"
                      style={{ fontFamily: "-apple-system, system-ui", fontSize: "13px", color: "rgba(250,248,244,0.62)", textDecoration: "none", lineHeight: 1.4 }}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* ── Trust row ──
          Answers the question a person asks before handing over card or bank
          details. Everything here is true and verifiable. */}
      <div className="px-5 pb-10" style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <div
          style={{
            borderTop: "1px solid rgba(201,169,110,0.12)",
            paddingTop: "26px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
            gap: "22px",
            alignItems: "start",
          }}
        >
          {TRUST.map((t) => (
            <div key={t.label}>
              <p
                className="font-sans"
                style={{ fontSize: "13px", fontWeight: 600, color: "rgba(250,248,244,0.78)", margin: 0 }}
              >
                {t.label}
              </p>
              <p
                className="font-sans"
                style={{ fontSize: "12px", color: "rgba(250,248,244,0.62)", margin: "3px 0 0", lineHeight: 1.5 }}
              >
                {t.detail}
              </p>
            </div>
          ))}

          <div>
            <p
              className="font-sans"
              style={{ fontSize: "13px", fontWeight: 600, color: "rgba(250,248,244,0.78)", margin: 0 }}
            >
              Talk to a person
            </p>
            <a
              href="mailto:support@tipachef.com"
              className="font-sans hover:text-ember transition-colors duration-200"
              style={{ fontSize: "12px", color: "rgba(250,248,244,0.62)", textDecoration: "none", display: "block", marginTop: "3px" }}
            >
              support@tipachef.com
            </a>
          </div>
        </div>
      </div>

      {/* Giant neo-brutal wordmark */}
      <div style={{ position:"relative" }}>
        <div className="pt-6 pb-0 leading-none select-none overflow-hidden relative">
          <p
            className="font-sans font-black text-center whitespace-nowrap"
            style={{
              fontSize: "18.5vw",
              lineHeight: 0.85,
              letterSpacing: "-0.02em",
              color: "transparent",
              WebkitTextStroke: "2px rgba(201,169,110,0.5)",
              textShadow: "none",
            }}
          >
            TIP A CHEF
          </p>
          <div
            aria-hidden
            className="footer-ghost font-sans font-black text-center whitespace-nowrap absolute inset-0 flex items-center justify-center"
            style={{
              fontSize: "18.5vw",
              lineHeight: 0.85,
              letterSpacing: "-0.02em",
              color: "#C9A96E",
              opacity: 0.18,
              paddingTop: "1.5rem",
            }}
          />
        </div>
      </div>

      {/* Thick ember rule */}
      <div style={{ height:"1px", background:"linear-gradient(90deg,transparent,rgba(201,169,110,0.3) 50%,transparent)", margin:"0 auto", maxWidth:"300px" }} />

      <div className="px-2 py-7 flex flex-wrap items-center justify-center gap-6">
        {BOTTOM_LINKS.map((l) => (
          <Link
            key={l.label}
            href={l.href}
            className="font-sans text-ivory/60 text-xs hover:text-ember transition-colors duration-200 whitespace-nowrap tracking-wide"
          >
            {l.label}
          </Link>
        ))}
        <span className="font-sans text-ivory/60 text-xs whitespace-nowrap">
          © {new Date().getFullYear()} Tip a Chef Ltd. All rights reserved.
        </span>
      </div>

    </footer>
  );
}
