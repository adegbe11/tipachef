import Link from "next/link";
import LightNavbar from "@/components/LightNavbar";
import Footer from "@/components/Footer";
import CityByline from "@/components/CityByline";
import DirectAnswer from "@/components/DirectAnswer";
import { assignAuthor, authorJsonLd } from "@/lib/authors";
import { jsonLd as safeJsonLd } from "@/lib/json-ld";

// One template for the evergreen "private chef" guide pages (cost, personal
// chef, dinner party). Each page passes its copy; this renders the layout,
// the breadcrumb and the structured data.

export interface GuideData {
  slug: string;              // path without the leading slash
  crumb: string;             // last breadcrumb label
  eyebrow: string;
  h1: string;
  intro: string;
  updated: string;           // ISO date the copy last changed
  coversLabel: string;
  answer: { q: string; a: string };
  service?: { name: string; type: string; description: string };
  prices?: { title: string; note: string; items: { label: string; price: string; desc: string }[] };
  table?: { caption: string; head: string[]; rows: { cells: string[]; href?: string }[] };
  sections: { h: string; p: string[] }[];
  faqs: { q: string; a: string }[];
  links: { href: string; label: string }[];
  cta: { title: string; text: string; href: string; label: string };
}

const SITE = "https://tipachef.com";
const serif = "var(--font-cormorant), Georgia, serif";
const sans = "-apple-system, system-ui";

const h2Style = { fontFamily: serif, fontSize: "clamp(1.7rem, 4vw, 2.5rem)", fontWeight: 500, color: "#111111", letterSpacing: "-0.02em", margin: "0 0 16px" } as const;
const pStyle = { fontFamily: sans, fontSize: "16.5px", lineHeight: 1.75, color: "#333333", margin: "0 0 18px" } as const;

export function guideJsonLd(d: GuideData) {
  const url = `${SITE}/${d.slug}`;
  const author = assignAuthor(d.slug);
  return {
    "@context": "https://schema.org",
    "@graph": [
      authorJsonLd(author),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          { "@type": "ListItem", position: 2, name: "Private Chef", item: `${SITE}/private-chef` },
          { "@type": "ListItem", position: 3, name: d.crumb, item: url },
        ],
      },
      {
        "@type": "Article",
        headline: d.h1,
        description: d.answer.a,
        dateModified: d.updated,
        author: { "@id": `${SITE}/#organization` },
        publisher: { "@id": `${SITE}/#organization` },
        mainEntityOfPage: url,
      },
      ...(d.service
        ? [{
            "@type": "Service",
            name: d.service.name,
            serviceType: d.service.type,
            description: d.service.description,
            provider: { "@type": "Organization", name: "Tip a Chef", url: SITE },
            areaServed: "Worldwide",
            url,
          }]
        : []),
      {
        "@type": "FAQPage",
        mainEntity: d.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}

export default function GuidePage({ d }: { d: GuideData }) {
  const author = assignAuthor(d.slug);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(guideJsonLd(d)) }} />
      <LightNavbar />
      <main style={{ background: "#FCFBF8", minHeight: "100vh", color: "#111111" }}>
        <div style={{ padding: "112px 20px 0", maxWidth: "820px", margin: "0 auto" }}>
          <nav aria-label="Breadcrumb" style={{ fontFamily: sans, fontSize: "13px", color: "#6b6b6b" }}>
            <Link href="/" style={{ color: "#6b6b6b", textDecoration: "none" }}>Home</Link>
            <span style={{ margin: "0 8px" }}>/</span>
            <Link href="/private-chef" style={{ color: "#6b6b6b", textDecoration: "none" }}>Private Chef</Link>
            <span style={{ margin: "0 8px" }}>/</span>
            <span style={{ color: "#8A6A2E", fontWeight: 600 }}>{d.crumb}</span>
          </nav>
        </div>

        <section style={{ padding: "20px 20px 0" }}>
          <div style={{ maxWidth: "820px", margin: "0 auto" }}>
            <p style={{ fontFamily: sans, fontSize: "12px", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#8A6A2E", margin: "0 0 12px" }}>
              {d.eyebrow}
            </p>
            <h1 style={{ fontFamily: serif, fontSize: "clamp(38px, 7vw, 66px)", fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.02, margin: "0 0 18px" }}>
              {d.h1}
            </h1>
            <p style={{ fontFamily: sans, fontSize: "clamp(16px, 2vw, 19px)", lineHeight: 1.55, color: "#444444", margin: "0 0 26px", maxWidth: "660px" }}>
              {d.intro}
            </p>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href={d.cta.href} style={{ display: "inline-flex", alignItems: "center", background: "#1a1208", color: "#F4E3C1", borderRadius: "100px", padding: "14px 30px", textDecoration: "none", fontFamily: sans, fontSize: "15px", fontWeight: 700 }}>
                {d.cta.label}
              </Link>
              <Link href="/private-chef" style={{ display: "inline-flex", alignItems: "center", background: "#ffffff", border: "1px solid #dcdcdc", color: "#333333", borderRadius: "100px", padding: "14px 28px", textDecoration: "none", fontFamily: sans, fontSize: "15px", fontWeight: 600 }}>
                Private chefs by city
              </Link>
            </div>
          </div>
        </section>

        <section style={{ padding: "32px 20px 0" }}>
          <div style={{ maxWidth: "820px", margin: "0 auto" }}>
            <CityByline author={author} reviewedISO={d.updated} coversLabel={d.coversLabel} />
            <DirectAnswer question={d.answer.q} answer={d.answer.a} />
          </div>
        </section>

        {d.prices && (
          <section style={{ padding: "48px 20px 0" }}>
            <div style={{ maxWidth: "820px", margin: "0 auto" }}>
              <h2 style={h2Style}>{d.prices.title}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(230px, 100%), 1fr))", gap: "14px" }}>
                {d.prices.items.map((p) => (
                  <div key={p.label} style={{ background: "#ffffff", border: "1px solid #ececec", borderRadius: "18px", padding: "22px" }}>
                    <p style={{ fontFamily: sans, fontSize: "13px", fontWeight: 600, color: "#6b6b6b", margin: "0 0 6px" }}>{p.label}</p>
                    <p style={{ fontFamily: serif, fontSize: "1.6rem", fontWeight: 600, color: "#8A6A2E", margin: "0 0 8px" }}>{p.price}</p>
                    <p style={{ fontFamily: sans, fontSize: "14px", color: "#555555", margin: 0, lineHeight: 1.6 }}>{p.desc}</p>
                  </div>
                ))}
              </div>
              <p style={{ fontFamily: sans, fontSize: "14px", color: "#555555", lineHeight: 1.65, margin: "16px 0 0" }}>{d.prices.note}</p>
            </div>
          </section>
        )}

        {d.sections.map((s) => (
          <section key={s.h} style={{ padding: "44px 20px 0" }}>
            <div style={{ maxWidth: "820px", margin: "0 auto" }}>
              <h2 style={h2Style}>{s.h}</h2>
              {s.p.map((p, i) => <p key={i} style={pStyle}>{p}</p>)}
            </div>
          </section>
        ))}

        {d.table && (
          <section style={{ padding: "44px 20px 0" }}>
            <div style={{ maxWidth: "820px", margin: "0 auto", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: sans, fontSize: "15px", color: "#333333", background: "#ffffff", border: "1px solid #ececec" }}>
                <caption style={{ ...h2Style, textAlign: "left", captionSide: "top" }}>{d.table.caption}</caption>
                <thead>
                  <tr>
                    {d.table.head.map((h) => (
                      <th key={h} scope="col" style={{ textAlign: "left", padding: "12px 16px", borderBottom: "1px solid #ececec", fontWeight: 700 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.table.rows.map((r) => (
                    <tr key={r.cells[0]}>
                      <th scope="row" style={{ textAlign: "left", padding: "12px 16px", borderBottom: "1px solid #f3f3f3", fontWeight: 600 }}>
                        {r.href ? <Link href={r.href} style={{ color: "#8A6A2E" }}>{r.cells[0]}</Link> : r.cells[0]}
                      </th>
                      {r.cells.slice(1).map((c, i) => (
                        <td key={i} style={{ padding: "12px 16px", borderBottom: "1px solid #f3f3f3" }}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section style={{ padding: "48px 20px 0" }}>
          <div style={{ maxWidth: "820px", margin: "0 auto" }}>
            <h2 style={h2Style}>Common questions</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {d.faqs.map((f) => (
                <div key={f.q} style={{ background: "#ffffff", border: "1px solid #efefef", borderRadius: "16px", padding: "20px 22px" }}>
                  <h3 style={{ fontFamily: sans, fontSize: "15px", fontWeight: 700, color: "#222222", margin: "0 0 8px" }}>{f.q}</h3>
                  <p style={{ fontFamily: sans, fontSize: "15px", color: "#555555", margin: 0, lineHeight: 1.65 }}>{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section style={{ padding: "44px 20px 0" }}>
          <div style={{ maxWidth: "820px", margin: "0 auto" }}>
            <h2 style={{ ...h2Style, fontSize: "clamp(1.4rem, 3vw, 1.8rem)" }}>Related guides</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {d.links.map((l) => (
                <Link key={l.href} href={l.href} style={{ background: "#ffffff", border: "1px solid #e3e3e3", borderRadius: "100px", padding: "10px 18px", textDecoration: "none", fontFamily: sans, fontSize: "14px", color: "#333333" }}>
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section style={{ padding: "56px 20px 100px" }}>
          <div style={{ maxWidth: "820px", margin: "0 auto", background: "#F7F3EA", border: "1px solid #ecdfc2", borderRadius: "24px", padding: "40px 32px", textAlign: "center" }}>
            <h2 style={{ ...h2Style, margin: "0 0 10px" }}>{d.cta.title}</h2>
            <p style={{ fontFamily: sans, fontSize: "16px", color: "#555555", lineHeight: 1.6, margin: "0 auto 24px", maxWidth: "520px" }}>{d.cta.text}</p>
            <Link href={d.cta.href} style={{ display: "inline-flex", background: "#1a1208", color: "#F4E3C1", borderRadius: "100px", padding: "14px 32px", textDecoration: "none", fontFamily: sans, fontSize: "15px", fontWeight: 700 }}>
              {d.cta.label}
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
