"use client";

import Image from "next/image";
import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import s from "./auth.module.css";

export { s as authStyles };

/** The account screens' frame: ambient light, logo bar and a frosted card. */
export function AuthShell({ barText, barLink, barHref, children }: { barText?: string; barLink?: string; barHref?: string; children: ReactNode }) {
  return (
    <main className={s.page}>
      <div className={s.aura} aria-hidden="true"><i /><i /><i /></div>
      <div className={s.grain} aria-hidden="true" />
      <header className={s.bar}>
        <Link href="/" className={s.brand}>
          <Image src="/tipchef-logo.png" alt="" width={30} height={30} priority />
          <span>Tip a Chef</span>
        </Link>
        {barLink && barHref && (
          <p className={s.barLink}>{barText}<Link href={barHref}>{barLink}</Link></p>
        )}
      </header>
      <div className={s.stage}>
        <section className={s.card}>{children}</section>
      </div>
    </main>
  );
}

export function Heading({ eyebrow, title, lede }: { eyebrow?: string; title: ReactNode; lede?: ReactNode }) {
  return (
    <>
      {eyebrow && <span className={s.eyebrow}>{eyebrow}</span>}
      <h1 className={s.title}>{title}</h1>
      {lede ? <p className={s.lede}>{lede}</p> : <div style={{ height: 24 }} />}
    </>
  );
}

/** Input whose label rests inside the field and floats up once there is text. */
export function Field({ label, affix, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; affix?: ReactNode }) {
  return (
    <label className={s.field}>
      <input aria-label={label} {...props} placeholder=" " />
      <span>{label}</span>
      {affix && <em className={s.affix}>{affix}</em>}
    </label>
  );
}

export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className={s.notice} role="alert">{children}{action}</div>;
}

export function Primary({ busy, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button {...props} className={s.primary} aria-busy={busy || undefined}>
      {busy ? <span className={s.spinner} aria-label="Please wait" /> : children}
    </button>
  );
}

/** True when Google sign-in is set up for this site. */
export const googleEnabled = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

/** Sign-in buttons for the providers passed in; nothing when none are. */
export function Providers({ onGoogle, onApple, disabled }: { onGoogle?: () => void; onApple?: () => void; disabled?: boolean }) {
  if (!onGoogle && !onApple) return null;
  return (
    <div className={s.providers}>
      {onApple && <button type="button" onClick={onApple} disabled={disabled} className={`${s.provider} ${s.apple}`}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
        </svg>
        Continue with Apple
      </button>}
      {onGoogle && <button type="button" onClick={onGoogle} disabled={disabled} className={`${s.provider} ${s.google}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        Continue with Google
      </button>}
    </div>
  );
}

export function Divider({ children = "or" }: { children?: ReactNode }) {
  return <div className={s.divider}>{children}</div>;
}

export function Legal() {
  return (
    <p className={s.foot}>
      By continuing, you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
    </p>
  );
}

/** Gold tile with an icon that draws itself: a tick or an envelope. */
export function Badge({ kind }: { kind: "check" | "mail" }) {
  return (
    <div className={s.badge} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {kind === "check"
          ? <path d="M5 12.5l4.5 4.5L19 7.5" />
          : <path d="M3.5 7.5l8.5 6 8.5-6M4.5 5.5h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z" />}
      </svg>
    </div>
  );
}
