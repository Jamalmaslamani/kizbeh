"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ABtn, AField, Card, PageHead, Toggle } from "@/components/admin";
import { supabase } from "@/lib/supabase";

type Q = { id: number; text: string; answer: string; accepted: string[]; is_active: boolean };
const empty = { id: 0, text: "", answer: "", accepted: "", is_active: true };

export default function QuestionsAdmin() {
  const { id } = useParams<{ id: string }>();
  const [cat, setCat] = useState<{ name: string } | null>(null);
  const [qs, setQs] = useState<Q[]>([]);
  const [edit, setEdit] = useState<typeof empty>(empty);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [{ data: c }, { data: q }] = await Promise.all([
      sb.from("categories").select("name").eq("id", id).maybeSingle(),
      sb.from("questions").select("id,text,answer,accepted,is_active").eq("category_id", id).order("id", { ascending: false }),
    ]);
    setCat(c); setQs((q as Q[]) ?? []);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!edit.text.trim() || !edit.answer.trim()) return setMsg("اكتب السؤال والجواب.");
    const row = {
      category_id: Number(id), text: edit.text.trim(), answer: edit.answer.trim(), is_active: edit.is_active,
      accepted: edit.accepted.split(/[،,]/).map((x) => x.trim()).filter(Boolean),
    };
    const sb = supabase();
    const { error } = edit.id ? await sb.from("questions").update(row).eq("id", edit.id) : await sb.from("questions").insert(row);
    if (error) return setMsg("ما زبط الحفظ.");
    setMsg(edit.id ? "انحفظ التعديل." : "انضاف السؤال."); setEdit(empty); load();
  }

  async function remove(q: Q) {
    if (!window.confirm(`تمسح السؤال: ${q.text}؟`)) return;
    await supabase().from("questions").delete().eq("id", q.id);
    load();
  }

  async function toggle(q: Q, v: boolean) {
    setQs((xs) => xs.map((x) => (x.id === q.id ? { ...x, is_active: v } : x)));
    await supabase().from("questions").update({ is_active: v }).eq("id", q.id);
  }

  return (
    <>
      <PageHead title={cat ? `أسئلة: ${cat.name}` : "الأسئلة"} sub={`${qs.length} سؤال`} action={<Link href="/admin" className="text-[15px]">← كل الأنواع</Link>} />
      <Card>
        <h2 className="m-0 text-lg font-extrabold">{edit.id ? "تعديل سؤال" : "سؤال جديد"}</h2>
        <AField id="qt" label="السؤال" value={edit.text} onChange={(v) => setEdit({ ...edit, text: v })} area />
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          <AField id="qa" label="الجواب الصح" value={edit.answer} onChange={(v) => setEdit({ ...edit, answer: v })} />
          <AField id="qx" label="أجوبة كمان بتنقبل (افصل بفاصلة)" value={edit.accepted} onChange={(v) => setEdit({ ...edit, accepted: v })} />
        </div>
        <p className="m-0 text-[13px] text-[#5B6478]">التطبيق بيسامح بالتشكيل والهمزات و«ال» والأخطاء الإملائية الصغيرة. ضيف هون الأسماء التانية للجواب (مثلاً: يونيكورن).</p>
        <div className="flex flex-wrap items-center gap-3">
          <ABtn onClick={save}>{edit.id ? "احفظ التعديل" : "ضيف السؤال"}</ABtn>
          {edit.id ? <ABtn kind="plain" onClick={() => setEdit(empty)}>إلغاء</ABtn> : null}
          {msg && <span className="text-sm text-[#146C4A]" role="status">{msg}</span>}
        </div>
      </Card>
      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[760px] border-collapse text-right text-[15px]">
          <thead><tr className="text-[13px] text-[#5B6478]">
            <th className="px-4 py-3 font-medium">السؤال</th><th className="px-4 py-3 font-medium">الجواب</th>
            <th className="px-4 py-3 font-medium">بيتقبل كمان</th><th className="px-4 py-3 font-medium">فعّال</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {qs.map((q) => (
              <tr key={q.id} className="border-t border-[#E6E9F0] align-top">
                <td className="max-w-[360px] px-4 py-3 font-medium">{q.text}</td>
                <td className="px-4 py-3 font-extrabold">{q.answer}</td>
                <td className="px-4 py-3 text-[13px] text-[#5B6478]">{q.accepted.join("، ")}</td>
                <td className="px-4 py-3"><Toggle on={q.is_active} label="فعّال" onChange={(v) => toggle(q, v)} /></td>
                <td className="whitespace-nowrap px-4 py-3">
                  <button type="button" className="ml-3 font-extrabold text-[#C93B2B]" onClick={() => { setEdit({ ...q, accepted: q.accepted.join("، ") }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>تعديل</button>
                  <button type="button" className="text-[#5B6478]" onClick={() => remove(q)}>مسح</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
