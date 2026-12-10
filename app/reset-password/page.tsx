"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell, Heading, Field, Notice, Primary, Badge, authStyles as s } from "@/components/auth/AuthUI";

export default function ResetPassword() {
  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");
  const [ready,     setReady]     = useState(false);
  const [done,      setDone]      = useState(false);
  const router  = useRouter();
  const supabase = createClient();

  useEffect(() => {
    // Supabase fires PASSWORD_RECOVERY when user clicks the reset link
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => subscription.unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpdate() {
    if (!password) return;
    if (password !== confirm) { setError("Passwords don't match"); return; }
    if (password.length < 6)  { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    setError("");
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateErr) { setError(updateErr.message); return; }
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
          <div className={s.loader} aria-hidden="true" />
          <Heading title="One moment" lede="Checking your reset link." />
          <p className={s.alt}>Nothing happening? <Link href="/forgot-password">Request a new link</Link></p>
        </div>
      ) : (
        <>
          <Heading eyebrow="Password" title="Set a new password" lede="Use at least 6 characters." />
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
