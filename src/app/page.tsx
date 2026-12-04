"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, ErrorLine, Logo } from "@/components/ui";
import { supabase, errorText } from "@/lib/supabase";
import { rememberNext, useAuth } from "@/lib/auth";

type Offer = { id: number; title: string; subtitle: string | null; old_price: number | null; new_price: number | null };

export default function Home() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date().toISOString();
    supabase()
      .from("offers")
      .select("id,title,subtitle,old_price,new_price")
      .eq("is_active", true)
      .or(`starts_at.is.null,starts_at.lte.${now}`)
      .or(`ends_at.is.null,ends_at.gte.${now}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => setOffer((data?.[0] as Offer) ?? null));
  }, []);

  function needsSetup(target: string) {
    if (!session) { rememberNext(target); router.push("/login"); return true; }
    if (!profile?.name) { rememberNext(target); router.push("/profile"); return true; }
    return false;
  }

  async function createRoom() {
    setErr(null);
    if (needsSetup("/?create=1")) return;
    setBusy(true);
    const { data, error } = await supabase().rpc("create_room");
    setBusy(false);
    if (error) return setErr(errorText(error));
    router.push(`/r/${data}`);
  }

  function joinRoom() {
    setErr(null);
    const c = code.trim();
    if (!/^\d{4,6}$/.test(c)) return setErr("اكتب كود الغرفة (5 أرقام).");
    if (needsSetup(`/r/${c}`)) return;
    router.push(`/r/${c}`);
  }

  // Coming back from login/profile with ?create=1 creates the room straight away
  useEffect(() => {
    if (loading || !session || !profile?.name) return;
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("create") === "1") {
      window.history.replaceState(null, "", "/");
      createRoom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, session, profile?.name]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col gap-[18px] px-5 pt-5 pb-7">
      {offer && (
        <div className="kz-fade flex items-center gap-3.5 rounded-[18px] bg-coral p-4 text-navy">
          <div className="flex flex-1 flex-col gap-1">
            <span className="self-start rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-extrabold text-coral">عرض</span>
            <span className="text-[17px] font-extrabold leading-snug">{offer.title}</span>
            {offer.subtitle && <span className="text-[13px] font-medium leading-snug">{offer.subtitle}</span>}
          </div>
          {offer.new_price != null && (
            <div className="flex min-w-16 flex-col items-center rounded-[14px] bg-navy px-3 py-2 text-white">
              {offer.old_price != null && <span className="text-xs text-muted line-through">{offer.old_price}</span>}
              <span className="font-display text-[30px] leading-none text-coral">{offer.new_price}</span>
              <span className="text-[11px] text-muted">دينار</span>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Logo big />
        <p className="m-0 mt-2 max-w-[280px] text-base leading-relaxed text-muted">
          اكتب كذبة بتقنع صحابك، واكشف الجواب الصح قبلهم.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <ErrorLine text={err} />
        <Btn onClick={createRoom} disabled={busy || loading}>{busy ? "لحظة…" : "أنشئ غرفة"}</Btn>
        <form className="flex items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); joinRoom(); }}>
          <div className="flex flex-1 flex-col gap-2">
            <label htmlFor="code" className="text-sm font-medium text-muted">عندك كود غرفة؟</label>
            <input id="code" inputMode="numeric" dir="ltr" value={code} maxLength={6}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="مثلاً 48213"
              className="h-[54px] w-full rounded-2xl border-2 border-line bg-surf px-4 text-center text-[17px] tracking-widest text-white outline-none focus:border-coral" />
          </div>
          <button type="submit" className="h-[54px] rounded-2xl border-2 border-line px-5 font-extrabold text-white">ادخل</button>
        </form>
        {profile?.is_admin && (
          <Link href="/admin" className="text-center text-sm text-muted">لوحة التحكم</Link>
        )}
      </div>
    </main>
  );
}
