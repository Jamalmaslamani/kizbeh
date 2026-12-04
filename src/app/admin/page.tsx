"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ABtn, Card, PageHead, Toggle } from "@/components/admin";
import { supabase } from "@/lib/supabase";

type Cat = { id: number; name: string; is_free: boolean; is_active: boolean; sort: number; questions: { count: number }[] };

export default function CategoriesAdmin() {
  const [cats, setCats] = useState<Cat[]>([]);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase().from("categories").select("*, questions(count)").order("sort").order("id");
    setCats((data as Cat[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function patch(id: number, v: Partial<Cat>) {
    setCats((cs) => cs.map((c) => (c.id === id ? { ...c, ...v } : c)));
    const { error } = await supabase().from("categories").update(v).eq("id", id);
    if (error) { setErr("ما زبط الحفظ."); load(); }
  }

  async function add() {
    const n = name.trim();
    if (!n) return;
    const { error } = await supabase().from("categories").insert({ name: n, sort: cats.length + 1 });
    if (error) return setErr("ما زبط، يمكن الاسم موجود.");
    setName(""); load();
  }

  return (
    <>
      <PageHead title="أنواع الأسئلة" sub="حدّد أي أنواع بتكون متاحة باللعبة المجانية لكل إيميل جديد." />
      <Card className="overflow-x-auto !p-0">
        <table className="w-full min-w-[720px] border-collapse text-right text-[15px]">
          <thead>
            <tr className="text-[13px] text-[#5B6478]">
              <th className="px-4 py-3.5 font-medium">النوع</th><th className="px-4 py-3.5 font-medium">عدد الأسئلة</th>
              <th className="px-4 py-3.5 font-medium">الحالة</th><th className="px-4 py-3.5 font-medium">باللعبة المجانية</th>
              <th className="px-4 py-3.5 font-medium">فعّالة</th><th className="px-4 py-3.5 font-medium" />
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id} className="border-t border-[#E6E9F0]">
                <td className="px-4 py-3.5 font-extrabold">{c.name}</td>
                <td className="px-4 py-3.5 text-[#3B4660]">{c.questions?.[0]?.count ?? 0}</td>
                <td className="px-4 py-3.5">
                  {c.is_free
                    ? <span className="rounded-full bg-[#DDF6EA] px-2.5 py-1 text-xs font-extrabold text-[#146C4A]">مجانية</span>
                    : <span className="rounded-full bg-[#EEF0F5] px-2.5 py-1 text-xs text-[#5B6478]">مدفوعة</span>}
                </td>
                <td className="px-4 py-3.5"><Toggle on={c.is_free} label={`متاحة باللعبة المجانية: ${c.name}`} onChange={(v) => patch(c.id, { is_free: v })} /></td>
                <td className="px-4 py-3.5"><Toggle on={c.is_active} label={`فعّالة: ${c.name}`} onChange={(v) => patch(c.id, { is_active: v })} /></td>
                <td className="px-4 py-3.5"><Link href={`/admin/categories/${c.id}`} className="font-extrabold text-[#C93B2B] no-underline">تعديل الأسئلة</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <h2 className="m-0 text-lg font-extrabold">نوع جديد</h2>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
            <label htmlFor="cname" className="text-[13px] font-medium text-[#5B6478]">اسم النوع</label>
            <input id="cname" value={name} onChange={(e) => setName(e.target.value)} className="h-[46px] rounded-xl border border-[#D5DAE5] px-3 outline-none focus:border-navy" />
          </div>
          <ABtn type="submit" kind="dark">+ ضيف النوع</ABtn>
        </form>
        {err && <p className="m-0 text-sm text-[#B3261E]">{err}</p>}
      </Card>
    </>
  );
}
