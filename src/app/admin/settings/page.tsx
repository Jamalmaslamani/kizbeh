"use client";
import { useEffect, useState } from "react";
import { ABtn, AField, Card, PageHead, Saved } from "@/components/admin";
import { supabase } from "@/lib/supabase";

type S = Record<string, number | boolean>;
const FIELDS: [string, string, string][] = [
  ["free_games", "ألعاب مجانية لكل إيميل", "لعبة"],
  ["rounds", "عدد الجولات", "جولات"],
  ["price_week", "سعر إعادة اللعبة: السبت – الأربعاء", "دينار"],
  ["price_weekend", "سعر إعادة اللعبة: الخميس – الجمعة", "دينار"],
  ["prize", "رصيد الفايز", "دينار"],
  ["answer_seconds", "وقت الجواب", "ثانية"],
  ["vote_seconds", "وقت التصويت", "ثانية"],
  ["category_seconds", "وقت اختيار النوع", "ثانية"],
  ["results_seconds", "وقت عرض النتيجة", "ثانية"],
  ["max_players", "أكتر عدد لاعبين بالغرفة", "لاعب"],
];

export default function SettingsAdmin() {
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { supabase().from("settings").select("*").eq("id", 1).single().then(({ data }) => setS(data)); }, []);

  async function save() {
    if (!s) return;
    const row: S = {};
    for (const [k] of FIELDS) row[k] = Number(s[k]);
    const { error } = await supabase().from("settings").update(row).eq("id", 1);
    setMsg(error ? "ما زبط الحفظ." : "انحفظت الإعدادات.");
  }

  if (!s) return <p>لحظة…</p>;
  return (
    <>
      <PageHead title="إعدادات اللعب" sub="الأسعار بتتحدد حسب توقيت الأردن." />
      <Card>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {FIELDS.map(([k, label, suffix]) => (
            <AField key={k} id={k} label={label} suffix={suffix} type="number" value={String(s[k])} onChange={(v) => setS({ ...s, [k]: v as unknown as number })} />
          ))}
        </div>
        <p className="m-0 text-[13px] text-[#5B6478]">الدفع لسا مش مفعّل: بعد اللعبة المجانية، الأدمن بيقدر يعيد اللعبة بدون دفع لحد ما نربط بوابة الدفع.</p>
        <div className="flex items-center gap-3"><ABtn onClick={save}>احفظ التغييرات</ABtn><Saved text={msg} /></div>
      </Card>
    </>
  );
}
