"use client";
import { useCallback, useEffect, useState } from "react";
import { ABtn, Card, PageHead, Saved } from "@/components/admin";
import { Mark } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { sendNotification } from "@/lib/adminApi";

type N = { id: number; title: string; body: string; audience: string; channels: string[]; status: string; scheduled_at: string | null; sent_at: string | null; created_at: string; sent_count: number };
const AUD: [string, string][] = [["all", "كل المستخدمين"], ["inactive_week", "ما لعبوا من أسبوع"], ["free_used", "خلّصوا لعبتهم المجانية"]];
const LINKS: [string, string][] = [["/", "الشاشة الرئيسية"], ["/?create=1", "إنشاء غرفة"]];
const STATUS: Record<string, [string, string, string]> = {
  sent: ["انبعت", "#146C4A", "#DDF6EA"], scheduled: ["مجدول", "#8A5A00", "#FFF1D6"],
  draft: ["مسودة", "#5B6478", "#EEF0F5"], failed: ["ما انبعت", "#B3261E", "#FCE4E1"],
};
const input = "h-[46px] w-full rounded-xl border border-[#D5DAE5] bg-white px-3 text-[15px] text-navy outline-none focus:border-navy";

export default function NotificationsAdmin() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("/");
  const [aud, setAud] = useState("all");
  const [push, setPush] = useState(true);
  const [mail, setMail] = useState(false);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [list, setList] = useState<N[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = supabase();
    const { data } = await sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(50);
    setList((data as N[]) ?? []);
    const c: Record<string, number> = {};
    await Promise.all(AUD.map(async ([k]) => { const { data } = await sb.rpc("audience_count", { p_audience: k }); c[k] = data ?? 0; }));
    setCounts(c);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create(status: "draft" | "scheduled") {
    const channels = [push && "push", mail && "email"].filter(Boolean);
    if (!title.trim() || !body.trim()) { setMsg("اكتب العنوان والنص."); return null; }
    if (!channels.length) { setMsg("اختار طريقة إرسال وحدة على الأقل."); return null; }
    if (status === "scheduled" && !at) { setMsg("اختار التاريخ والساعة."); return null; }
    const { data, error } = await supabase().from("notifications").insert({
      title: title.trim(), body: body.trim(), link, audience: aud, channels, status,
      scheduled_at: status === "scheduled" ? new Date(at).toISOString() : null,
    }).select("id").single();
    if (error) { setMsg("ما زبط الحفظ."); return null; }
    return data.id as number;
  }

  async function send() {
    setBusy(true); setMsg(null);
    const id = await create(when === "later" ? "scheduled" : "draft");
    if (id && when === "now") {
      try { const r = await sendNotification(id); setMsg(`انبعت لـ${r.recipients} مستخدم.`); setTitle(""); setBody(""); }
      catch { setMsg("ما انبعت. شيك مفاتيح الإشعارات والإيميل بالإعدادات."); }
    } else if (id) { setMsg("انجدول الإشعار."); setTitle(""); setBody(""); }
    setBusy(false); load();
  }

  async function test() {
    setBusy(true); setMsg(null);
    const id = await create("draft");
    if (id) {
      try { await sendNotification(id, true); setMsg("انبعتت تجربة إلك."); } catch { setMsg("ما زبطت التجربة."); }
      await supabase().from("notifications").delete().eq("id", id);
    }
    setBusy(false); load();
  }

  const radio = (on: boolean) => `flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 ${on ? "border-navy" : "border-[#D5DAE5]"}`;
  return (
    <>
      <PageHead title="الإشعارات" sub="اكتب إشعار وابعته للاعبين، هلأ أو بوقت محدد." />
      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_480px]">
          <Card>
            <h2 className="m-0 text-lg font-extrabold">إشعار جديد</h2>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="t" className="text-[13px] font-medium text-[#5B6478]">العنوان</label>
              <input id="t" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className={input} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="b" className="text-[13px] font-medium text-[#5B6478]">النص</label>
              <textarea id="b" rows={3} value={body} maxLength={150} onChange={(e) => setBody(e.target.value)} className={`${input} h-auto resize-y py-3 leading-relaxed`} />
              <span dir="ltr" className="text-left text-xs text-[#5B6478]">{body.length} / 150</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="lnk" className="text-[13px] font-medium text-[#5B6478]">لما يكبس عليه بيفتح</label>
              <select id="lnk" value={link} onChange={(e) => setLink(e.target.value)} className={input}>
                {LINKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 text-[13px] font-medium text-[#5B6478]">لمين</legend>
              <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
                {AUD.map(([k, l]) => (
                  <label key={k} className={radio(aud === k)}>
                    <input type="radio" name="aud" checked={aud === k} onChange={() => setAud(k)} className="mt-0.5 h-[18px] w-[18px] accent-navy" />
                    <span className="flex flex-col"><span className="text-sm font-medium">{l}</span><span className="text-xs text-[#5B6478]">{counts[k] ?? "…"} مستخدم</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1 text-[13px] font-medium text-[#5B6478]">عن طريق</legend>
              <div className="flex flex-wrap gap-x-6">
                <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="h-[18px] w-[18px] accent-navy" />إشعار على الموبايل والمتصفح</label>
                <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="h-[18px] w-[18px] accent-navy" />إيميل</label>
              </div>
            </fieldset>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 text-[13px] font-medium text-[#5B6478]">إيمتى</legend>
              <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
                <label className={radio(when === "now")}><input type="radio" name="when" checked={when === "now"} onChange={() => setWhen("now")} className="mt-0.5 h-[18px] w-[18px] accent-navy" /><span className="text-sm font-medium">هلأ</span></label>
                <label className={radio(when === "later")}><input type="radio" name="when" checked={when === "later"} onChange={() => setWhen("later")} className="mt-0.5 h-[18px] w-[18px] accent-navy" /><span className="text-sm font-medium">بوقت محدد</span></label>
              </div>
              {when === "later" && <input type="datetime-local" dir="ltr" aria-label="التاريخ والساعة" value={at} onChange={(e) => setAt(e.target.value)} className={input} />}
            </fieldset>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <ABtn onClick={send} disabled={busy}>{when === "later" ? "جدول الإشعار" : "ابعت الإشعار"}</ABtn>
              <ABtn kind="plain" onClick={test} disabled={busy}>ابعت تجربة إلي</ABtn>
              <Saved text={msg} />
            </div>
          </Card>
        </div>
        <div className="min-w-0 flex-[1_1_300px]">
          <section className="flex flex-col gap-3.5 rounded-2xl bg-gradient-to-b from-[#2C4170] to-navy p-5">
            <h2 className="m-0 text-[15px] font-extrabold text-white">المعاينة</h2>
            <div className="flex items-start gap-3 rounded-[18px] bg-white p-3.5 text-navy shadow-xl">
              <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-[10px] bg-navy"><Mark size={26} /></span>
              <div className="flex flex-1 flex-col gap-0.5">
                <div className="flex justify-between text-xs text-[#5B6478]"><b className="text-navy">كذبة</b><span>هلأ</span></div>
                <b className="text-[15px]">{title || "عنوان الإشعار"}</b>
                <span className="text-sm leading-snug text-[#3B4660]">{body || "نص الإشعار بيبين هون."}</span>
              </div>
            </div>
            <span className="text-[13px] leading-relaxed text-[#D5DCEB]">هيك رح يبين على موبايل اللاعب.</span>
          </section>
        </div>
      </div>
      <Card className="overflow-x-auto !p-0">
        <h2 className="m-0 px-4 pt-4 text-lg font-extrabold">الإشعارات السابقة</h2>
        <table className="w-full min-w-[680px] border-collapse text-right text-[15px]">
          <thead><tr className="text-[13px] text-[#5B6478]">
            <th className="px-4 py-3 font-medium">العنوان</th><th className="px-4 py-3 font-medium">لمين</th>
            <th className="px-4 py-3 font-medium">عن طريق</th><th className="px-4 py-3 font-medium">التاريخ</th><th className="px-4 py-3 font-medium">الحالة</th>
          </tr></thead>
          <tbody>
            {list.map((n) => {
              const st = STATUS[n.status] ?? STATUS.draft;
              const d = n.sent_at ?? n.scheduled_at ?? n.created_at;
              return (
                <tr key={n.id} className="border-t border-[#E6E9F0]">
                  <td className="px-4 py-3 font-extrabold">{n.title}</td>
                  <td className="px-4 py-3 text-[#3B4660]">{AUD.find(([k]) => k === n.audience)?.[1]}</td>
                  <td className="px-4 py-3 text-[#3B4660]">{n.channels.map((c) => (c === "push" ? "إشعار" : "إيميل")).join(" + ")}</td>
                  <td className="px-4 py-3 text-[13px] text-[#3B4660]" dir="ltr">{new Date(d).toLocaleString()}</td>
                  <td className="px-4 py-3"><span className="rounded-full px-2.5 py-1 text-xs font-extrabold" style={{ color: st[1], background: st[2] }}>{st[0]}{n.status === "sent" ? ` · ${n.sent_count}` : ""}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
