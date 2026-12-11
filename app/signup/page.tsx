"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { AuthShell, Heading, Field, Notice, Primary, Providers, Divider, Legal, Badge, googleEnabled, authStyles as s } from "@/components/auth/AuthUI";
import { checkEmail as validateEmail } from "@/lib/email-check";
import { api, startGoogle } from "@/lib/api-client";

export default function SignUp() {
  const [slug,       setSlug]       = useState("");
  const [showAuth,   setShowAuth]   = useState(false);
  const [email,      setEmail]      = useState("");
  const [password,   setPassword]   = useState("");
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const [trap,       setTrap]       = useState("");
  const [suggest,    setSuggest]    = useState("");
  const [slugStatus, setSlugStatus] = useState<"idle"|"checking"|"taken"|"available">("idle");

  const slugValue  = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
  const profileUrl = `tipachef.com/${slugValue || "yourname"}`;
  const fullUrl    = `https://tipachef.com/${slugValue}`;

  // Debounce slug availability check
  useEffect(() => {
    if (!slugValue || slugValue.length < 2) { setSlugStatus("idle"); return; }
    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      const { data } = await api<{ available?: boolean }>(`/api/chefs?slug=${encodeURIComponent(slugValue)}`);
      setSlugStatus(data.available ? "available" : "taken");
    }, 500);
    return () => clearTimeout(timer);
  }, [slugValue]);

  async function signUpWithGoogle() {
    setLoading(true); setError("");
    const problem = await startGoogle(`/onboarding?slug=${slugValue}`);
    if (problem) { setError(problem); setLoading(false); }
  }

  async function signUpWithEmail() {
    if (!email || !password) return;
    setError("");
    // Bots fill the hidden field; show them the usual screen without sending anything.
    if (trap) { setCheckEmail(true); return; }
    const checked = validateEmail(email);
    if (!checked.ok) { setError(checked.error); setSuggest(checked.suggestion || ""); return; }
    if (password.length < 8) { setError("Use 8 or more characters for your password."); return; }
    setLoading(true);

    const { ok, data } = await api("/api/auth/sign-up", { method: "POST", body: { email: checked.email, password, slug: slugValue } });
    setLoading(false);
    if (!ok) { setError(data.error ?? "We couldn't create your account. Please try again."); return; }
    // Same screen whether the email is new or already has an account.
    setCheckEmail(true);
  }

  const canProceed = slugValue.length >= 2 && slugStatus === "available";

  return (
    <AuthShell barText="Have an account?" barLink="Sign in" barHref="/login">
      {checkEmail ? (
        <div className={s.center}>
          <Badge kind="mail" />
          <Heading title="Check your email" lede={<>We sent a link to <strong>{email}</strong>. Open it to activate your account and set up your chef page. Already have an account? Sign in instead.</>} />
          <p className={s.alt}><Link href="/login">Back to sign in</Link></p>
        </div>
      ) : !showAuth ? (
        <>
          <Heading eyebrow="Join the kitchen" title="Claim your page" lede="Pick the name diners will scan to tip you." />
          <div className={`${s.handle} ${slugStatus === "taken" ? s.taken : slugStatus === "available" ? s.free : ""}`}>
            <span className={s.prefix}>tipachef.com/</span>
            <input aria-label="Your page name" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="yourname" autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} onKeyDown={(e) => e.key === "Enter" && canProceed && setShowAuth(true)} />
            {slugStatus === "checking" && <span className={s.status}>Checking…</span>}
            {slugStatus === "taken" && <span className={`${s.status} ${s.no}`}>Taken</span>}
            {slugStatus === "available" && <span className={`${s.status} ${s.ok}`} aria-label="Available">✓</span>}
          </div>
          {slugStatus === "taken" && <p className={s.hint}>That name is taken. Try another.</p>}
          <div className={`${s.reveal} ${canProceed ? s.open : ""}`}>
            <div>
              <div className={s.qr}>
                <span className={s.code}>{canProceed && <QRCodeSVG value={fullUrl} size={72} fgColor="#111111" bgColor="#FFFFFF" level="M" />}</span>
                <span style={{ minWidth: 0 }}>
                  <strong>{profileUrl}</strong>
                  <small>Your QR code, ready to print for the table.</small>
                  <span className={s.pill}>Yours on sign-up</span>
                </span>
              </div>
            </div>
          </div>
          <Primary onClick={() => setShowAuth(true)} disabled={!canProceed}>Continue</Primary>
          <Legal />
        </>
      ) : (
        <>
          <Heading eyebrow={profileUrl} title="Create your account" lede="Choose how you’d like to sign up." />
          {error && (
            <Notice action={suggest ? <button type="button" onClick={() => { setEmail(suggest); setSuggest(""); setError(""); }}>Use it</button> : undefined}>{error}</Notice>
          )}
          {googleEnabled && (
            <>
              <Providers onGoogle={signUpWithGoogle} disabled={loading} />
              <Divider>or use your email</Divider>
            </>
          )}
          <div className={s.stack}>
            <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className={s.trap} />
            <Field label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && signUpWithEmail()} />
          </div>
          <Primary onClick={signUpWithEmail} disabled={loading || !email || !password} busy={loading}>Create account</Primary>
          <p className={s.alt}><button type="button" className={s.textButton} onClick={() => setShowAuth(false)}>Change page name</button></p>
          <Legal />
        </>
      )}
    </AuthShell>
  );
}
