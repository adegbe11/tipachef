"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AuthShell, Heading, Field, Notice, Primary, Providers, Divider, Legal, authStyles as s } from "@/components/auth/AuthUI";
import { checkEmail as validateEmail } from "@/lib/email-check";

export default function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [suggest,   setSuggest]   = useState("");
  const supabase = createClient();

  async function sendPasswordReset() {
    if (!email) { setError("Enter your email address above first."); return; }
    const checked = validateEmail(email);
    if (!checked.ok) { setError(checked.error); setSuggest(checked.suggestion || ""); return; }
    setLoading(true); setError("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(checked.email, {
      redirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard`,
    });
    setLoading(false);
    if (resetError) { setError(resetError.message); return; }
    setResetSent(true);
  }

  async function signInWithGoogle() {
    setLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard` },
    });
    if (oauthError) { setError(oauthError.message); setLoading(false); }
  }

  async function signInWithApple() {
    setLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "apple",
      options: { redirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard` },
    });
    if (oauthError) { setError(oauthError.message); setLoading(false); }
  }

  async function signInWithEmail() {
    if (!email || !password) return;
    setLoading(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      const msg = signInError.message.toLowerCase();
      if (msg.includes("invalid") || msg.includes("credentials") || msg.includes("wrong")) {
        setError("Incorrect email or password. Please try again.");
      } else if (msg.includes("not confirmed") || msg.includes("email not confirmed")) {
        setError("Please confirm your email first. Check your inbox for a verification link.");
      } else if (msg.includes("too many")) {
        setError("Too many attempts. Please wait a moment and try again.");
      } else {
        setError(signInError.message);
      }
      setLoading(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <AuthShell barText="New here?" barLink="Create an account" barHref="/signup">
      <Heading eyebrow="Welcome back" title="Sign in" lede="Good to see you back in the kitchen." />
      {error && <Notice action={suggest && <button type="button" onClick={() => { setEmail(suggest); setSuggest(""); setError(""); }}>Use it</button>}>{error}</Notice>}
      <Providers onGoogle={signInWithGoogle} onApple={signInWithApple} disabled={loading} />
      <Divider>or use your email</Divider>
      <div className={s.stack}>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && signInWithEmail()} />
      </div>
      <div className={s.row}>
        {resetSent
          ? <span className={s.sentNote}>Reset link sent. Check your inbox.</span>
          : <button type="button" onClick={sendPasswordReset} disabled={loading} className={s.textButton}>Forgot password?</button>}
      </div>
      <Primary onClick={signInWithEmail} disabled={loading || !email || !password} busy={loading}>Sign in</Primary>
      <Legal />
    </AuthShell>
  );
}
