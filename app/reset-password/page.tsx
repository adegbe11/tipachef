"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { AuthShell, Heading, Field, Notice, Primary, Badge, authStyles as s } from "@/components/auth/AuthUI";

export default function ResetPassword() {
  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");
  const [ready,     setReady]     = useState(false);
  const [invalid,   setInvalid]   = useState(false);
  const [done,      setDone]      = useState(false);
  const router  = useRouter();

  useEffect(() => {
    // The emailed reset link signs this browser in, then lands here.
    api<{ user: { id: string } | null }>("/api/auth/me").then(({ data }) => {
      if (data.user) setReady(true);
      else setInvalid(true);
    });
  }, []);

  async function handleUpdate() {
    if (!password) return;
    if (password !== confirm) { setError("Passwords don't match"); return; }
    if (password.length < 8)  { setError("Use 8 or more characters."); return; }
    setLoading(true);
    setError("");
    const { ok, data } = await api("/api/auth/password", { method: "POST", body: { password } });
    setLoading(false);
    if (!ok) { setError(data.error ?? "Couldn't save your password. Please try again."); return; }
    setDone(true);
    setTimeout(() => router.replace("/dashboard"), 2000);
  }

  return (
    <AuthShell>
      {done ? (
        <div className={s.center}>
          <Badge kind="check" />
          <Heading title="Password updated" lede="Taking you to your dashboard…" />
        </div>
      ) : !ready ? (
        <div className={s.center}>
          {!invalid && <div className={s.loader} aria-hidden="true" />}
          <Heading title={invalid ? "Link expired" : "One moment"} lede={invalid ? "Ask for a new reset link." : "Checking your reset link."} />
          <p className={s.alt}><Link href="/forgot-password">Request a new link</Link></p>
        </div>
      ) : (
        <>
          <Heading eyebrow="Password" title="Set a new password" lede="Use at least 8 characters." />
          {error && <Notice>{error}</Notice>}
          <div className={s.stack}>
            <Field label="New password" type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleUpdate()} />
          </div>
          <Primary onClick={handleUpdate} disabled={loading || !password || !confirm} busy={loading}>Update password</Primary>
        </>
      )}
    </AuthShell>
  );
}
