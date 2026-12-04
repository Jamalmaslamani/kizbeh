"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, ErrorLine, Mark, Note, Screen, TopBar } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { nextStep, useAuth } from "@/lib/auth";

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function Login() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!loading && session && profile) router.replace(nextStep(profile));
  }, [loading, session, profile, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function google() {
    setErr(null);
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/done` },
    });
    if (error) setErr("ما زبط الدخول بـGoogle، جرّب بالإيميل.");
  }

  async function sendCode() {
    setErr(null);
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr("اكتب إيميل صحيح.");
    setBusy(true);
    const { error } = await supabase().auth.signInWithOtp({ email: e, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/done` } });
    setBusy(false);
    if (error) return setErr("ما قدرنا نبعت الكود، جرّب بعد شوي.");
    setEmail(e);
    setStep("code");
    setWait(60);
  }

  async function verify() {
    setErr(null);
    if (code.length < 6) return setErr("اكتب الكود كامل.");
    setBusy(true);
    const { error } = await supabase().auth.verifyOtp({ email, token: code, type: "email" });
    setBusy(false);
    if (error) return setErr("الكود غلط أو انتهى، جرّب كمان مرة.");
    // the auth listener loads the profile; the effect above moves on
  }

  if (step === "code")
    return (
      <Screen>
        <TopBar />
        <h1 className="m-0 font-display text-[34px] font-normal leading-tight">دخّل الكود</h1>
        <p className="m-0 text-[15px] leading-relaxed text-muted">
          بعتنالك إيميل على <span dir="ltr" className="font-medium text-white">{email}</span>. اكبس عاللينك اللي فيه، أو إذا وصلك كود اكتبه هون.
        </p>
        <label htmlFor="otp" className="sr-only">الكود</label>
        <input id="otp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={10}
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="h-16 w-full rounded-2xl border-2 border-line bg-surf text-center text-3xl font-extrabold tracking-[0.3em] text-white outline-none focus:border-coral" />
        <div className="flex justify-between text-sm text-muted">
          <span>
            ما وصلك؟{" "}
            <button type="button" disabled={wait > 0} onClick={sendCode} className="font-extrabold text-coral disabled:text-muted">
              ابعت مرة تانية
            </button>
          </span>
          {wait > 0 && <span dir="ltr">0:{String(wait).padStart(2, "0")}</span>}
        </div>
        <ErrorLine text={err} />
        <div className="flex-1" />
        <Note>بعد هالمرة رح تضل مسجّل دخول على هالجهاز، وما رح نطلب منك كود مرة تانية.</Note>
        <Btn onClick={verify} disabled={busy}>{busy ? "لحظة…" : "تأكيد"}</Btn>
        <button type="button" onClick={() => { setStep("email"); setCode(""); }} className="text-sm text-muted">غيّر الإيميل</button>
      </Screen>
    );

  return (
    <Screen>
      <TopBar />
      <div className="flex flex-col items-center gap-2.5 pt-6 text-center">
        <Mark size={84} />
        <h1 className="m-0 font-display text-[34px] font-normal leading-tight">سجّل دخولك</h1>
        <p className="m-0 max-w-[290px] text-[15px] leading-relaxed text-muted">
          كل إيميل إله أول لعبة مجانية. بتسجّل مرة وحدة وبتضل داخل على طول.
        </p>
      </div>
      <button type="button" onClick={google}
        className="flex h-14 items-center justify-center gap-2.5 rounded-2xl bg-white text-[17px] font-extrabold text-[#1F1F1F]">
        <GoogleIcon /> كمّل مع Google
      </button>
      <div className="flex items-center gap-3 text-[13px] text-muted">
        <span className="h-px flex-1 bg-line" />أو بالإيميل<span className="h-px flex-1 bg-line" />
      </div>
      <form className="flex flex-col gap-[18px]" onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-medium text-muted">الإيميل</label>
          <input id="email" type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="name@email.com"
            className="h-[54px] w-full rounded-2xl border-2 border-line bg-surf px-4 text-left text-[17px] text-white outline-none focus:border-coral" />
        </div>
        <ErrorLine text={err} />
        <Btn type="submit" disabled={busy}>{busy ? "لحظة…" : "ابعتلي كود"}</Btn>
      </form>
      <div className="flex-1" />
      <p className="m-0 text-center text-xs leading-relaxed text-muted">بالدخول إنت موافق على الشروط وسياسة الخصوصية.</p>
    </Screen>
  );
}
