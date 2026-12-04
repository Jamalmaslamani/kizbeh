"use client";
import type { ReactNode } from "react";

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-extrabold">{title}</h1>
        {sub && <p className="m-0 text-[15px] text-[#5B6478]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`flex flex-col gap-4 rounded-2xl border border-[#E6E9F0] bg-white p-5 ${className}`}>{children}</section>;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`flex h-7 w-12 rounded-full p-[3px] transition ${on ? "justify-start bg-[#1F9D6B]" : "justify-end bg-[#C9CFDC]"}`}>
      <span className="block h-[22px] w-[22px] rounded-full bg-white" />
    </button>
  );
}

export function AField({
  id, label, value, onChange, type = "text", suffix, area, dir,
}: { id: string; label: string; value: string | number; onChange: (v: string) => void; type?: string; suffix?: string; area?: boolean; dir?: "ltr" | "rtl" }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-[#5B6478]">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-[#D5DAE5] bg-white px-3 focus-within:border-navy">
        {area ? (
          <textarea id={id} value={value} rows={3} onChange={(e) => onChange(e.target.value)} dir={dir}
            className="min-w-0 flex-1 resize-y bg-transparent py-3 text-[15px] leading-relaxed text-navy outline-none" />
        ) : (
          <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} dir={dir}
            className="h-[46px] min-w-0 flex-1 bg-transparent text-[15px] text-navy outline-none" />
        )}
        {suffix && <span className="text-[13px] text-[#5B6478]">{suffix}</span>}
      </div>
    </div>
  );
}

export function ABtn({ children, onClick, kind = "primary", disabled, type = "button" }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "dark" | "plain" | "danger"; disabled?: boolean; type?: "button" | "submit" }) {
  const k =
    kind === "primary" ? "bg-coral text-navy font-extrabold" :
    kind === "dark" ? "bg-navy text-white font-extrabold" :
    kind === "danger" ? "border border-[#F3C4BE] bg-white text-[#B3261E]" : "border border-[#D5DAE5] bg-white text-navy";
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`h-11 rounded-xl px-5 text-[15px] disabled:opacity-50 ${k}`}>
      {children}
    </button>
  );
}

export function Saved({ text }: { text: string | null }) {
  if (!text) return null;
  return <span role="status" className="text-sm text-[#146C4A]">{text}</span>;
}
