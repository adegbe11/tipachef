"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell, Heading, Notice, authStyles as s } from "@/components/auth/AuthUI";

// Google returns here with #id_token=...&state=... (the fragment never reaches any server but ours).
export default function GoogleReturn() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    history.replaceState(null, "", "/auth/google");
    const idToken = hash.get("id_token");
    const state = hash.get("state");
    if (!idToken || !state) {
      setError(hash.get("error") === "access_denied" ? "Google sign-in was cancelled." : "Google sign-in didn't work. Please try again.");
      return;
    }
    fetch("/api/auth/google", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: idToken, state }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as { next?: string; error?: string };
        if (!response.ok) throw new Error(payload.error || "Google sign-in didn't work. Please try again.");
        const next = payload.next ?? "";
        if (next.startsWith("tipachef://")) window.location.replace(next);
        else window.location.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Google sign-in didn't work. Please try again."));
  }, []);

  return (
    <AuthShell>
      {error ? (
        <>
          <Heading title="Sign-in stopped" />
          <Notice>{error}</Notice>
          <p className={s.alt}><Link href="/login">Back to sign in</Link></p>
        </>
      ) : (
        <div className={s.center}>
          <div className={s.loader} aria-hidden="true" />
          <Heading title="Signing you in" />
        </div>
      )}
    </AuthShell>
  );
}
