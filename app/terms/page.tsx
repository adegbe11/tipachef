import type { Metadata } from "next";
import LightNavbar from "@/components/LightNavbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Terms of Service, Tip a Chef",
  description:
    "Read the Tip a Chef Terms of Service. These terms govern your use of tipachef.com, chef profiles, and the tipping platform.",
  keywords: ["tip a chef terms", "tipachef terms of service", "chef tipping platform terms"],
  openGraph: {
    title: "Terms of Service, Tip a Chef",
    description: "The rules for using Tip a Chef, written in plain English.",
    url: "https://tipachef.com/terms",
    type: "website",
  },
  alternates: { canonical: "https://tipachef.com/terms" },
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="py-8" style={{ borderBottom: "1px solid #f0f0f0" }}>
      <h2 className="font-sans font-semibold text-graphite text-base mb-4">{title}</h2>
      <div className="font-sans font-light leading-relaxed space-y-3 text-sm" style={{ color: "#666666" }}>
        {children}
      </div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="bg-white min-h-screen">
      <LightNavbar />

      <main className="content-container max-w-3xl pt-36 pb-24 md:pt-48">
        <p className="font-sans text-xs font-medium uppercase tracking-widest mb-6" style={{ color: "#8A6A2E" }}>
          Legal
        </p>
        <h1 className="font-sans font-semibold text-graphite mb-2" style={{ fontSize: "2rem", letterSpacing: "-0.02em" }}>
          Terms of Service
        </h1>
        <p className="font-sans text-sm mb-12" style={{ color: "#6b6b6b" }}>
          Last updated: 1 May 2026
        </p>

        <Section id="intro" title="1. Introduction">
          <p>
            These Terms of Service govern your use of Tip a Chef (tipachef.com), operated by Tip a Chef Ltd
            (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;). By creating an account or using our platform, you agree to these terms.
            If you do not agree, please do not use the service.
          </p>
        </Section>

        <Section id="service" title="2. What We Provide">
          <p>
            Tip a Chef provides a platform that allows diners to send direct tips to chefs via a public
            profile page and QR code, and to request and pay for private chef bookings. We facilitate payments through Stripe Connect. We are not a payment
            institution, Stripe processes and holds funds.
          </p>
          <p>
            Tips sent through Tip a Chef are voluntary and non-refundable. They do not form part of any
            employment contract between a chef and their employer.
          </p>
        </Section>

        <Section id="accounts" title="3. Chef Accounts">
          <p>
            To create a chef profile you must be at least 18 years old and a legitimate culinary professional.
            You are responsible for the accuracy of information on your profile, including your name, role,
            restaurant, and location.
          </p>
          <p>
            You must connect a valid Stripe account to receive payouts. Tips are transferred directly to your
            Stripe balance. Tip a Chef does not hold funds on your behalf.
          </p>
          <p>
            We reserve the right to suspend or remove accounts that contain false information, violate these
            terms, or are used for fraudulent purposes.
          </p>
        </Section>

        <Section id="fees" title="4. Fees and Payments">
          <p>
            Creating a chef profile is free. There are no monthly fees. A platform fee of 5% is deducted
            from tips processed through Stripe Connect when a chef has connected their Stripe account.
            Diners pay a small service fee on each tip, shown before they pay, which covers card costs.
            The chef still receives 95% of the tip.
          </p>
          <p>
            Tips and bookings can only be paid to chefs who have finished setting up their Stripe account.
            Until then the chef&apos;s page does not take payments.
          </p>
          <p>
            If a payment is refunded or disputed, the chef&apos;s share is taken back from their Stripe balance.
          </p>
        </Section>

        <Section id="bookings" title="5. Private Chef Bookings">
          <p>
            A booking is an agreement between the diner and the chef. The chef sets the price, the menu and
            what is included. Tip a Chef takes the payment through Stripe and keeps a 5% fee. The chef receives 95%.
          </p>
          <p>
            Diner and chef agree any changes or cancellations with each other. If the chef cancels, the diner gets
            a full refund. If the diner cancels, any refund is up to the chef, unless the law where the event takes
            place says otherwise. To ask for a refund, reply to your booking email or contact us.
          </p>
          <p>
            Chefs are independent. They are not employed by Tip a Chef, and they are responsible for food safety,
            any licences they need, and the taxes on what they earn.
          </p>
        </Section>

        <Section id="conduct" title="6. Acceptable Use">
          <p>You must not use Tip a Chef to:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Submit false, misleading, or fraudulent tips or profile information</li>
            <li>Impersonate another person or chef</li>
            <li>Use the platform for money laundering or any unlawful financial activity</li>
            <li>Scrape, copy, or reproduce platform content without permission</li>
            <li>Attempt to circumvent Stripe&apos;s payment systems</li>
          </ul>
        </Section>

        <Section id="ip" title="7. Intellectual Property">
          <p>
            The Tip a Chef brand, logo, design, and written content are owned by Tip a Chef Ltd. Chef
            profile content (photos, bios) remains owned by the chef who submitted it. By uploading content
            to your profile, you grant us a non-exclusive licence to display it on the platform.
          </p>
        </Section>

        <Section id="liability" title="8. Limitation of Liability">
          <p>
            Tip a Chef is provided &quot;as is&quot;. We do not guarantee uninterrupted service or that tips will
            always be processed without delay. To the maximum extent permitted by law, we are not liable
            for indirect, incidental, or consequential losses arising from your use of the platform.
          </p>
          <p>
            Our total liability to you for any claim arising from these terms is limited to the amount
            of fees paid to us in the preceding 12 months, or £100, whichever is greater.
          </p>
        </Section>

        <Section id="termination" title="9. Account Termination">
          <p>
            You may delete your account at any time from your dashboard. We may suspend or terminate
            accounts that violate these terms, with or without notice depending on the severity of the breach.
          </p>
          <p>
            On termination, your public profile is removed and your handle is not given to anyone else. We keep
            records of tips and bookings as the law requires. Any pending payouts are handled according to
            Stripe&apos;s standard policies.
          </p>
        </Section>

        <Section id="changes" title="10. Changes to These Terms">
          <p>
            We may update these terms from time to time. We will notify registered chefs of material
            changes by email. Continued use of the platform after changes constitutes acceptance.
          </p>
        </Section>

        <Section id="law" title="11. Governing Law">
          <p>
            These terms are governed by the laws of England and Wales. Any disputes will be subject to
            the exclusive jurisdiction of the courts of England and Wales.
          </p>
        </Section>

        <div className="pt-8">
          <p className="font-sans text-sm" style={{ color: "#6b6b6b" }}>
            Questions about these terms? Email us at{" "}
            <a href="mailto:hello@tipachef.com" className="underline hover:text-graphite transition-colors">
              hello@tipachef.com
            </a>
            {" "}or visit our{" "}
            <a href="/contact" className="underline hover:text-graphite transition-colors">
              contact page
            </a>.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
