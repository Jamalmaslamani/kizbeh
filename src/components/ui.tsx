"use client";
import Link from "next/link";
import type { ReactNode } from "react";

export const NAVY = "#12213F";
export const CORAL = "#FF6B5B";

/** The winking speech-bubble mark */
export function Mark({ size = 32, body = CORAL, feat = NAVY }: { size?: number; body?: string; feat?: string }) {
  return (
    <svg width={size} height={Math.round((size * 110) / 120)} viewBox="0 0 120 110" aria-hidden="true">
      <path d="M20 8 H100 A16 16 0 0 1 116 24 V66 A16 16 0 0 1 100 82 H46 L24 102 L28 82 H20 A16 16 0 0 1 4 66 V24 A16 16 0 0 1 20 8 Z" fill={body} />
      <circle cx="44" cy="40" r="6.5" fill={feat} />
      <path d="M68 41 Q77 32 86 41" stroke={feat} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M40 58 Q60 72 84 55" stroke={feat} strokeWidth="6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ big = false }: { big?: boolean }) {
  if (big)
    return (
      <div className="flex flex-col items-center gap-1 text-center">
        <Mark size={112} />
        <div className="font-display text-coral leading-none" style={{ fontSize: 88 }}>كذبة</div>
        <div dir="ltr" className="font-extrabold tracking-[0.32em] -mr-[0.32em] text-lg">KIZBEH</div>
      </div>
    );
  return (
    <Link href="/" className="flex items-center gap-2 no-underline" aria-label="كذبة، الرئيسية">
      <Mark size={30} />
      <span className="font-display text-coral text-[26px] leading-none">كذبة</span>
    </Link>
  );
}

export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <main className={`mx-auto flex min-h-dvh w-full max-w-[440px] flex-col gap-[18px] px-5 pt-5 pb-7 ${className}`}>
      {children}
    </main>
  );
}

export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between">
      <Logo />
      {right}
    </div>
  );
}

export function Pill({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "mint" | "sun" }) {
  const cls =
    tone === "mint" ? "bg-[#1F4D3D] text-mint" : tone === "sun" ? "bg-sun text-navy font-extrabold" : "bg-surf text-muted";
  return <span className={`rounded-full px-3 py-1.5 text-[13px] font-medium ${cls}`}>{children}</span>;
}

type BtnProps = {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "primary" | "ghost" | "muted";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
};

export function Btn({ children, onClick, href, variant = "primary", disabled, type = "button", className = "" }: BtnProps) {
  const base =
    "flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-lg font-extrabold no-underline transition active:scale-[0.98] disabled:opacity-50";
  const v =
    variant === "primary"
      ? "bg-coral text-navy"
      : variant === "ghost"
        ? "border-2 border-line text-white"
        : "bg-surf text-muted font-medium text-base";
  if (href)
    return (
      <Link href={href} className={`${base} ${v} ${className}`}>
        {children}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${v} ${className}`}>
      {children}
    </button>
  );
}

export function Field({
  id, label, value, onChange, placeholder, area = false, dir, type = "text", maxLength = 80, autoFocus,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string;
  area?: boolean; dir?: "ltr" | "rtl"; type?: string; maxLength?: number; autoFocus?: boolean;
}) {
  const cls =
    "w-full rounded-2xl border-2 border-line bg-surf px-4 text-[17px] text-white outline-none placeholder:text-muted/70 focus:border-coral";
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted">{label}</label>
      {area ? (
        <textarea id={id} rows={3} value={value} maxLength={maxLength} autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${cls} resize-none py-3.5`} />
      ) : (
        <input id={id} type={type} dir={dir} value={value} maxLength={maxLength} autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${cls} h-[54px]`} />
      )}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[14px] bg-surf px-3.5 py-3">
      <Mark size={24} />
      <span className="text-sm leading-relaxed text-muted">{children}</span>
    </div>
  );
}

export function ErrorLine({ text }: { text?: string | null }) {
  if (!text) return null;
  return <p role="alert" className="m-0 rounded-xl bg-coral/15 px-3 py-2 text-sm text-coral-2">{text}</p>;
}

export function Spinner({ label = "لحظة…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted">
      <div className="kz-pop"><Mark size={64} /></div>
      <span>{label}</span>
    </div>
  );
}

export function Lock({ size = 16, color = "#A9B6D3" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export function Crown() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" role="img" aria-label="أدمن">
      <path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7z" fill="#FFC857" />
    </svg>
  );
}
