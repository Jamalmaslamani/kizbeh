"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Mark } from "@/components/ui";
import { rememberNext, useAuth } from "@/lib/auth";

const NAV = [
  { href: "/admin", label: "أنواع الأسئلة" },
  { href: "/admin/offers", label: "العروض" },
  { href: "/admin/notifications", label: "الإشعارات" },
  { href: "/admin/settings", label: "الإعدادات" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, profile, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!loading && !session) { rememberNext("/admin"); router.replace("/login"); }
  }, [loading, session, router]);

  if (loading || !profile) return <div className="p-10 text-center text-muted">لحظة…</div>;
  if (!profile.is_admin)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-10 text-center">
        <Mark size={64} />
        <p className="text-lg font-extrabold">هالصفحة للأدمن بس.</p>
        <Link href="/">رجوع للرئيسية</Link>
      </div>
    );

  return (
    <div className="flex min-h-dvh flex-wrap bg-[#F4F6FA] text-navy">
      <aside className="flex max-w-full flex-[1_1_220px] flex-col gap-5 bg-navy px-4 py-6">
        <div className="flex items-center gap-2 px-1.5">
          <Mark size={32} />
          <span className="font-display text-[28px] leading-none text-coral">كذبة</span>
          <span className="mr-auto text-xs text-muted">الأدمن</span>
        </div>
        <nav aria-label="القائمة" className="flex flex-col gap-1">
          {NAV.map((n) => {
            const on = n.href === "/admin" ? path === "/admin" || path.startsWith("/admin/categories") : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                className={`block rounded-xl px-3.5 py-3 no-underline ${on ? "bg-coral font-extrabold text-navy" : "font-medium text-[#D5DCEB]"}`}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/" className="mt-auto px-3.5 text-sm text-muted">← للعبة</Link>
      </aside>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 p-6 md:p-8">{children}</main>
    </div>
  );
}
