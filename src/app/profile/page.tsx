"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar, FACE_KEYS, FACES } from "@/components/Avatar";
import { Btn, ErrorLine, Field, Screen, Spinner, TopBar } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { takeNext, useAuth } from "@/lib/auth";

export default function ProfilePage() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [avatar, setAvatar] = useState("wink");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
    if (profile) { setAvatar(profile.avatar || "wink"); setName(profile.name || ""); }
  }, [loading, session, profile, router]);

  async function upload(file: File) {
    if (!session) return;
    if (file.size > 3 * 1024 * 1024) return setErr("الصورة كبيرة، اختار وحدة أصغر من 3MB.");
    setBusy(true); setErr(null);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${session.user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase().storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
    setBusy(false);
    if (error) return setErr("ما زبط رفع الصورة، جرّب وحدة تانية.");
    setAvatar(supabase().storage.from("avatars").getPublicUrl(path).data.publicUrl);
  }

  async function save() {
    if (!session) return;
    const n = name.trim();
    if (n.length < 2) return setErr("اكتب اسمك (حرفين على الأقل).");
    setBusy(true); setErr(null);
    const { error } = await supabase().from("profiles").update({ name: n.slice(0, 20), avatar }).eq("id", session.user.id);
    setBusy(false);
    if (error) return setErr("ما زبط الحفظ، جرّب كمان مرة.");
    router.replace(takeNext());
  }

  if (loading || !profile) return <Screen><Spinner /></Screen>;

  const uploaded = avatar.startsWith("http");
  return (
    <Screen>
      <TopBar />
      <h1 className="m-0 font-display text-[34px] font-normal leading-tight">اختار شخصيتك</h1>
      <div className="flex flex-col items-center gap-2">
        <div className="kz-pop rounded-full ring-4 ring-surf" key={avatar}><Avatar avatar={avatar} size={112} /></div>
        <span className="text-sm text-muted">هيك رح يشوفك صحابك</span>
      </div>
      <div className="grid grid-cols-4 gap-y-4" role="radiogroup" aria-label="الشخصيات">
        {FACE_KEYS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={avatar === k} aria-label={FACES[k].label}
            onClick={() => setAvatar(k)}
            className={`justify-self-center rounded-full ${avatar === k ? "ring-[3px] ring-coral ring-offset-[3px] ring-offset-navy" : ""}`}>
            <Avatar avatar={k} size={68} />
          </button>
        ))}
        <button type="button" aria-label="ارفع صورتك" onClick={() => fileRef.current?.click()}
          className={`flex h-[68px] w-[68px] items-center justify-center justify-self-center overflow-hidden rounded-full border-2 border-dashed border-line bg-surf ${uploaded ? "ring-[3px] ring-coral ring-offset-[3px] ring-offset-navy" : ""}`}>
          {uploaded ? <Avatar avatar={avatar} size={68} /> : (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#A9B6D3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
            </svg>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      <Field id="name" label="اكتب اسمك" value={name} onChange={setName} placeholder="اسمك باللعبة" maxLength={20} />
      <ErrorLine text={err} />
      <div className="flex-1" />
      <Btn onClick={save} disabled={busy}>{busy ? "لحظة…" : "يلا"}</Btn>
    </Screen>
  );
}
