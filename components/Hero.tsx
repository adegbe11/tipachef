"use client";

import { useEffect, useRef, useState } from "react";

const CYCLING_WORDS = ["cooking", "craft", "passion", "art"];

export default function Hero() {
  const imgRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [wordIdx, setWordIdx] = useState(0);
  const [wordVisible, setWordVisible] = useState(true);

  // Cycling headline word
  useEffect(() => {
    const id = setInterval(() => {
      setWordVisible(false);
      setTimeout(() => {
        setWordIdx((i) => (i + 1) % CYCLING_WORDS.length);
        setWordVisible(true);
      }, 380);
    }, 2800);
    return () => clearInterval(id);
  }, []);

  // The video is decoration. Start it only once the page has loaded, and
  // never on data saver or for people who asked for less motion; the poster
  // stands in until then (and for good on those devices).
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => {
      v.src = "/tipchefhero-sm.mp4";
      v.play().catch(() => {});
    };
    if (document.readyState === "complete") {
      const t = setTimeout(start, 1200);
      return () => clearTimeout(t);
    }
    const onLoad = () => setTimeout(start, 1200);
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);

  // Parallax scroll on the background image
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    const onScroll = () => {
      el.style.transform = `translateY(${window.scrollY * 0.22}px)`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section className="relative min-h-screen flex flex-col items-center overflow-hidden text-ivory">

      {/* ── Background layer ─────────────────────────────────── */}
      <div className="absolute inset-0">
        {/* Parallax video */}
        <div ref={imgRef} className="absolute inset-0 scale-110 will-change-transform">
          <video
            ref={videoRef}
            muted
            loop
            playsInline
            preload="none"
            poster="/tipchefhero-poster.webp"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        </div>

        {/* Centered radial vignette — keeps subject visible, darkens edges (Apple-style) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 75% at 50% 45%, rgba(17,17,17,0.55) 0%, rgba(17,17,17,0.85) 70%, rgba(17,17,17,0.95) 100%)",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-graphite/40 via-transparent to-graphite/80" />

        {/* Ambient ember glow */}
        <div
          className="absolute w-[700px] h-[700px] rounded-full blur-3xl pointer-events-none"
          style={{
            top: "30%",
            left: "50%",
            transform: "translateX(-50%)",
            background: "radial-gradient(circle, rgba(201,169,110,0.12) 0%, transparent 70%)",
            animation: "orbDrift 16s ease-in-out infinite",
          }}
        />

        {/* Film grain */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
            opacity: 0.04,
            mixBlendMode: "overlay",
          }}
        />
      </div>


      {/* ── Middle: headline + subtitle + CTAs ────────────────── */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 max-w-4xl mx-auto py-10">
        <h1
          className="font-display leading-none mb-8"
          style={{
            fontSize: "clamp(2.8rem, 9vw, 7rem)",
            fontWeight: 300,
          }}
        >
          {/* Visually hidden prefix — gives Google "Tip a Chef" in the H1 */}
          <span className="sr-only">Tip a Chef. </span>
          Earn what your{" "}
          <span
            className="text-ember-gradient italic inline-block"
            style={{
              opacity: wordVisible ? 1 : 0,
              transform: wordVisible ? "translateY(0)" : "translateY(-12px)",
              transition: "opacity 0.35s ease, transform 0.38s ease",
              minWidth: "5ch",
              display: "inline-block",
            }}
          >
            {CYCLING_WORDS[wordIdx]}
          </span>
          <br />
          <span className="text-ember-gradient italic">deserves.</span>
        </h1>

        <p
          className="font-sans text-ivory/75 max-w-xl mx-auto mb-10 leading-relaxed font-light"
          style={{
            fontSize: "clamp(1.05rem, 1.5vw, 1.25rem)",
          }}
        >
          A direct way for diners to support the chef behind the meal. Create your page, share your QR code, and keep 95% of every tip.
        </p>

        <div
          className="flex flex-wrap items-center justify-center gap-4 opacity-0 animate-fade-up"
          style={{ animationDelay: "0.75s", animationFillMode: "forwards" }}
        >
          <a
            href="/signup"
            className="brutal-btn press inline-flex items-center gap-2 px-9 py-4 rounded-full bg-ember text-graphite font-sans font-bold text-sm tracking-wide hover:bg-ember-light transition-colors duration-200"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            Create Your Chef Profile
          </a>
          <a
            href="/search"
            className="press inline-flex items-center gap-2 px-8 py-4 rounded-full text-ivory font-sans font-medium text-sm tracking-wide transition-all duration-300"
            style={{ background:"rgba(255,255,255,0.06)", backdropFilter:"blur(16px)", border:"1.5px solid rgba(255,255,255,0.18)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Tip a Chef
          </a>
        </div>
      </div>

    </section>
  );
}
