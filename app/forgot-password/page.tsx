"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AuthShell, Heading, Field, Notice, Primary, Badge, authStyles as s } from "@/components/auth/AuthUI";
import { checkEmail as validateEmail } from "@/lib/email-check";

export default function ForgotPassword() {
  const [email,   setEmail]   = useState("");
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState("");
  const [suggest, setSuggest] = useState("");
  const supabase = createClient();

  async function handleReset() {
    if (!email) return;
    setError("");
    const checked = validateEmail(email);
    if (!checked.ok) { setError(checked.error); setSuggest(checked.suggestion || ""); return; }
    setLoading(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(checked.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (resetErr) { setError(resetErr.message); return; }
    setSent(true);
  }

  return (
    <AuthShell barText="Remembered it?" barLink="Sign in" barHref="/login">
      {sent ? (
        <div className={s.center}>
          <Badge kind="mail" />
          <Heading title="Check your inbox" lede={<>We sent a reset link to <strong>{email}</strong>. Open it to choose a new password.</>} />
          <p className={s.alt}><Link href="/login">Back to sign in</Link></p>
        </div>
      ) : (
        <>
          <Heading eyebrow="Password" title="Forgot it?" lede="Enter your email and we’ll send you a link to set a new one." />
          {error && <Notice action={suggest && <button type="button" onClick={() => { setEmail(suggest); setSuggest(""); setError(""); }}>Use it</button>}>{error}</Notice>}
          <Field label="Email" type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleReset()} />
          <Primary onClick={handleReset} disabled={loading || !email} busy={loading}>Send reset link</Primary>
        </>
      )}
    </AuthShell>
  );
}
