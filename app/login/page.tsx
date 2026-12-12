"use client";

import { useEffect, useState } from "react";
import { AuthShell, Heading, Field, Notice, Primary, Providers, Divider, Legal, googleEnabled, authStyles as s } from "@/components/auth/AuthUI";
import { checkEmail as validateEmail } from "@/lib/email-check";
import { api, startGoogle } from "@/lib/api-client";

export default function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [suggest,   setSuggest]   = useState("");

  // An expired or used email link comes back here with a short reason.
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("error");
    if (reason && reason.length < 200) setError(reason);
  }, []);

  async function sendPasswordReset() {
    if (!email) { setError("Enter your email address above first."); return; }
    const checked = validateEmail(email);
    if (!checked.ok) { setError(checked.error); setSuggest(checked.suggestion || ""); return; }
    setLoading(true); setError("");
    const { ok, data } = await api("/api/auth/link", { method: "POST", body: { email: checked.email, purpose: "reset" } });
    setLoading(false);
    if (!ok) { setError(data.error ?? "We couldn't send the email. Please try again."); return; }
    setResetSent(true);
  }

  async function signInWithGoogle() {
    setLoading(true); setError("");
    const problem = await startGoogle("/dashboard");
    if (problem) { setError(problem); setLoading(false); }
  }

  async function signInWithEmail() {
    if (!email || !password) return;
    setLoading(true);
    setError("");
    const { ok, data } = await api("/api/auth/sign-in", { method: "POST", body: { email: email.trim(), password } });
    if (!ok) {
      setError(data.error ?? "Sign-in isn't working right now. Please try again.");
      setLoading(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <AuthShell barText="New here?" barLink="Create an account" barHref="/signup">
      <Heading eyebrow="Welcome back" title="Sign in" lede="Good to see you back in the kitchen." />
      {error && <Notice action={suggest && <button type="button" onClick={() => { setEmail(suggest); setSuggest(""); setError(""); }}>Use it</button>}>{error}</Notice>}
      {googleEnabled && (
        <>
          <Providers onGoogle={signInWithGoogle} disabled={loading} />
          <Divider>or use your email</Divider>
        </>
      )}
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
