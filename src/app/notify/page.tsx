"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, Mark, Screen, Spinner, TopBar } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { enablePush, isIosBrowserTab, pushSupported } from "@/lib/push";
import { nextStep, useAuth } from "@/lib/auth";

function Bell() {
  return (
    <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#12213F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" /><path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

export default function NotifyPrompt() {
  const router = useRouter();
  const { session, profile, loading, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(isIosBrowserTab()), []);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [loading, session, router]);

  async function finish(enable: boolean) {
    if (!session) return;
    setBusy(true);
    if (enable) await enablePush(session.user.id).catch(() => false);
    await supabase().from("profiles").update({ notify_prompted: true }).eq("id", session.user.id);
    const p = await refresh();
    router.replace(nextStep(p));
  }

  if (loading || !profile) return <Screen><Spinner /></Screen>;

  return (
    <Screen>
      <TopBar />
      <div className="flex flex-1 flex-col items-center justify-center gap-[18px] text-center">
        <span className="flex h-28 w-28 items-center justify-center rounded-full bg-coral"><Bell /></span>
        <h1 className="m-0 font-display text-[32px] font-normal leading-tight">خلّيك أول واحد بيعرف بالعروض</h1>
        <p className="m-0 max-w-[300px] text-[15px] leading-relaxed text-muted">
          لما ننزّل عرض جديد بنبعتلك إشعار، وهيك بتلحق تلعب بسعر أقل مع صحابك.
        </p>
        <div className="flex w-full items-start gap-3 rounded-[20px] bg-white/95 p-3.5 text-right text-navy">
          <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-[10px] bg-navy"><Mark size={26} /></span>
          <div className="flex flex-1 flex-col gap-0.5">
            <div className="flex justify-between text-xs text-[#5B6478]"><b className="text-navy">كذبة</b><span>هلأ</span></div>
            <b className="text-[15px]">عرض الويكند وصل!</b>
            <span className="text-sm leading-snug text-[#3B4660]">الخميس والجمعة العب مرة كمان بسعر أقل.</span>
          </div>
        </div>
        {ios && (
          <p className="m-0 rounded-xl bg-surf px-3 py-2 text-[13px] leading-relaxed text-muted">
            عالآيفون: اكبس زر المشاركة وبعدين «إضافة إلى الشاشة الرئيسية»، وافتح كذبة من هناك لتوصلك الإشعارات.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2.5">
        <Btn onClick={() => finish(true)} disabled={busy || !pushSupported()}>
          {pushSupported() ? "فعّل الإشعارات" : "الإشعارات مش مدعومة هون"}
        </Btn>
        <button type="button" onClick={() => finish(false)} disabled={busy} className="h-12 text-[15px] text-muted">مش هلأ</button>
      </div>
    </Screen>
  );
}
