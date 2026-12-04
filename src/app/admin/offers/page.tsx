"use client";
import { useCallback, useEffect, useState } from "react";
import { ABtn, AField, Card, PageHead, Saved, Toggle } from "@/components/admin";
import { supabase } from "@/lib/supabase";
import { sendNotification } from "@/lib/adminApi";

type Offer = { id: number; title: string; subtitle: string | null; old_price: number | null; new_price: number | null; starts_at: string | null; ends_at: string | null; is_active: boolean };
const blank = { id: 0, title: "", subtitle: "", old_price: "", new_price: "", starts_at: "", ends_at: "", is_active: true };
const toLocal = (s: string | null) => (s ? new Date(s).toISOString().slice(0, 16) : "");

export default function OffersAdmin() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [f, setF] = useState(blank);
  const [notify, setNotify] = useState(true);
  const [push, setPush] = useState(true);
  const [mail, setMail] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase().from("offers").select("*").order("created_at", { ascending: false });
    setOffers((data as Offer[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function publish() {
    if (!f.title.trim()) return setMsg("اكتب عنوان العرض.");
    setBusy(true); setMsg(null);
    const sb = supabase();
    const row = {
      title: f.title.trim(), subtitle: f.subtitle.trim() || null,
      old_price: f.old_price === "" ? null : Number(f.old_price), new_price: f.new_price === "" ? null : Number(f.new_price),
      starts_at: f.starts_at ? new Date(f.starts_at).toISOString() : null, ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null,
      is_active: f.is_active,
    };
    const { error } = f.id ? await sb.from("offers").update(row).eq("id", f.id) : await sb.from("offers").insert(row);
    if (error) { setBusy(false); return setMsg("ما زبط الحفظ."); }
    if (notify && row.is_active && (push || mail)) {
      const channels = [push && "push", mail && "email"].filter(Boolean);
      const body = f.subtitle.trim() || (row.new_price != null ? `السعر صار ${row.new_price} دينار.` : "في عرض جديد بكذبة.");
      const { data: n } = await sb.from("notifications").insert({ title: row.title, body, link: "/", audience: "all", channels }).select("id").single();
      if (n) {
        try { const r = await sendNotification(n.id); setMsg(`انشر العرض، ووصل الإشعار لـ${r.recipients} مستخدم.`); }
        catch { setMsg("انشر العرض، بس الإشعار ما انبعت. شيك إعدادات الإشعارات."); }
      }
    } else setMsg("انحفظ العرض.");
    setBusy(false); setF(blank); load();
  }

  async function toggle(o: Offer, v: boolean) {
    setOffers((xs) => xs.map((x) => (x.id === o.id ? { ...x, is_active: v } : x)));
    await supabase().from("offers").update({ is_active: v }).eq("id", o.id);
  }

  return (
    <>
      <PageHead title="العروض" sub="العرض الفعّال بيطلع فوق اللوغو بالشاشة الأولى لكل اللاعبين." />
      <Card>
        <h2 className="m-0 text-lg font-extrabold">{f.id ? "تعديل العرض" : "عرض جديد"}</h2>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          <AField id="o-title" label="العنوان" value={f.title} onChange={(v) => setF({ ...f, title: v })} />
          <AField id="o-sub" label="الوصف" value={f.subtitle} onChange={(v) => setF({ ...f, subtitle: v })} />
          <AField id="o-old" label="السعر القديم (مشطوب)" type="number" suffix="دينار" value={f.old_price} onChange={(v) => setF({ ...f, old_price: v })} />
          <AField id="o-new" label="سعر العرض" type="number" suffix="دينار" value={f.new_price} onChange={(v) => setF({ ...f, new_price: v })} />
          <AField id="o-from" label="من تاريخ (اختياري)" type="datetime-local" value={f.starts_at} onChange={(v) => setF({ ...f, starts_at: v })} dir="ltr" />
          <AField id="o-to" label="لتاريخ (اختياري)" type="datetime-local" value={f.ends_at} onChange={(v) => setF({ ...f, ends_at: v })} dir="ltr" />
        </div>
        <div className="flex items-center gap-2.5 text-sm"><Toggle on={f.is_active} label="ظاهر" onChange={(v) => setF({ ...f, is_active: v })} /> ظاهر بالشاشة الأولى</div>
        <div className="flex flex-col gap-2 rounded-xl border border-[#E6E9F0] bg-[#F9FAFC] p-4">
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-[18px] w-[18px] accent-navy" />ابعت إشعار لكل المستخدمين لما ينشر</label>
          {notify && (
            <div className="flex flex-wrap gap-x-6">
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="h-[18px] w-[18px] accent-navy" />إشعار على الموبايل والمتصفح</label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="h-[18px] w-[18px] accent-navy" />إيميل</label>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ABtn onClick={publish} disabled={busy}>{busy ? "لحظة…" : f.id ? "احفظ العرض" : notify ? "انشر العرض وابعت الإشعار" : "انشر العرض"}</ABtn>
          {f.id ? <ABtn kind="plain" onClick={() => setF(blank)}>إلغاء</ABtn> : null}
          <Saved text={msg} />
        </div>
      </Card>
      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[680px] border-collapse text-right text-[15px]">
          <thead><tr className="text-[13px] text-[#5B6478]">
            <th className="px-4 py-3 font-medium">العرض</th><th className="px-4 py-3 font-medium">السعر</th>
            <th className="px-4 py-3 font-medium">المدة</th><th className="px-4 py-3 font-medium">ظاهر</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o.id} className="border-t border-[#E6E9F0]">
                <td className="px-4 py-3"><b>{o.title}</b><div className="text-[13px] text-[#5B6478]">{o.subtitle}</div></td>
                <td className="px-4 py-3">{o.old_price != null && <s className="ml-2 text-[#5B6478]">{o.old_price}</s>}{o.new_price}</td>
                <td className="px-4 py-3 text-[13px] text-[#5B6478]" dir="ltr">{o.starts_at ? new Date(o.starts_at).toLocaleDateString() : "—"} → {o.ends_at ? new Date(o.ends_at).toLocaleDateString() : "—"}</td>
                <td className="px-4 py-3"><Toggle on={o.is_active} label={`ظاهر: ${o.title}`} onChange={(v) => toggle(o, v)} /></td>
                <td className="px-4 py-3"><button type="button" className="font-extrabold text-[#C93B2B]" onClick={() => setF({ id: o.id, title: o.title, subtitle: o.subtitle ?? "", old_price: o.old_price?.toString() ?? "", new_price: o.new_price?.toString() ?? "", starts_at: toLocal(o.starts_at), ends_at: toLocal(o.ends_at), is_active: o.is_active })}>تعديل</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
