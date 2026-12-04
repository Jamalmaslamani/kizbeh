"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Btn, Crown, ErrorLine, Field, Lock, Note, Pill, Screen, TopBar } from "@/components/ui";
import type { Player, RoomState } from "@/lib/room";

type P = { s: RoomState; left: number | null; isAdmin: boolean; call: (fn: string, args?: Record<string, unknown>) => Promise<unknown> };

const ORD = ["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"];
const roundName = (n: number) => ORD[n] ?? `رقم ${n}`;
const fmt = (s: number | null) => (s == null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

function usePlayers(s: RoomState) {
  return useMemo(() => Object.fromEntries(s.players.map((p) => [p.id, p])) as Record<string, Player>, [s.players]);
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try { return await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, err, run, setErr };
}

function RoundBar({ s, left, extra }: { s: RoomState; left: number | null; extra?: boolean }) {
  return (
    <TopBar right={
      <div className="flex gap-2">
        <Pill>الجولة {s.round} من {s.total_rounds}</Pill>
        {extra !== false && left != null && <Pill tone="sun"><span dir="ltr">{fmt(left)}</span></Pill>}
      </div>
    } />
  );
}

function QuestionCard({ s }: { s: RoomState }) {
  if (!s.question) return null;
  return (
    <div className="flex flex-col gap-2.5 rounded-[20px] bg-surf p-5">
      <span className="text-[13px] font-medium text-coral">{s.question.category}</span>
      <p className="m-0 text-[22px] font-extrabold leading-relaxed">{s.question.text}</p>
    </div>
  );
}

function Progress({ s, field, label }: { s: RoomState; field: "done" | "voted"; label: string }) {
  const done = s.players.filter((p) => p[field]);
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex -space-x-1.5 space-x-reverse">
        {done.map((p) => <Avatar key={p.id} avatar={p.avatar} size={30} />)}
      </div>
      <span className="text-sm text-muted">{done.length} من {s.players.length} {label}</span>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-coral text-sm font-extrabold text-navy">{n}</span>
      <span className="text-base font-extrabold">{children}</span>
    </div>
  );
}

function Ranking({ s, deltas }: { s: RoomState; deltas?: Record<string, number> }) {
  const sorted = [...s.players].sort((a, b) => b.score - a.score);
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {sorted.map((p, i) => (
        <li key={p.id} className="flex items-center gap-3 border-b border-line py-2">
          <span className="w-[18px] font-extrabold text-muted">{i + 1}</span>
          <Avatar avatar={p.avatar} size={32} />
          <span className="flex-1 text-base font-medium">{p.id === s.me.id ? `${p.name} (إنت)` : p.name}</span>
          {deltas && deltas[p.id] > 0 && <span className="text-[13px] font-extrabold text-mint">+{deltas[p.id]}</span>}
          <span className="min-w-[18px] text-left text-base font-extrabold">{p.score}</span>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */

export function LobbyPhase({ s, isAdmin, call }: P) {
  const a = useAction();
  const [copied, setCopied] = useState(false);
  const [sel, setSel] = useState<number[]>(s.selected_categories);
  useEffect(() => setSel(s.selected_categories), [s.selected_categories]);
  const admin = s.players.find((p) => p.id === s.admin_id);
  const free = s.next_game_free;
  const link = typeof window !== "undefined" ? `${window.location.origin}/r/${s.code}` : "";

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "كذبة", text: "تعال العب معي كذبة!", url: link });
      else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch {}
  }

  function toggle(id: number) {
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    setSel(next);
    a.run(() => call("set_categories", { p_categories: next }));
  }

  const canStart = s.players.length >= 2 && sel.length > 0;
  return (
    <Screen>
      <TopBar right={free ? <Pill tone="mint">أول لعبة مجانية</Pill> : <Pill>لعبة جديدة</Pill>} />
      <div className="flex items-center gap-3.5 rounded-[18px] bg-surf px-4 py-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted">كود الغرفة</span>
          <span dir="ltr" className="text-[32px] font-extrabold leading-tight tracking-[0.1em] text-coral">{s.code}</span>
        </div>
        <div className="flex-1" />
        <button type="button" onClick={share} className="h-11 rounded-xl bg-coral px-4 text-sm font-extrabold text-navy">
          {copied ? "انتسخ ✓" : "شارك اللينك"}
        </button>
      </div>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-base font-extrabold">اللاعبين</h2>
          <span className="text-[13px] text-muted">{s.players.length} جوا الغرفة</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.players.map((p) => (
            <div key={p.id} className="kz-fade flex w-14 flex-col items-center gap-1">
              <div className="relative">
                <Avatar avatar={p.avatar} size={46} />
                {p.id === s.admin_id && <span className="absolute -top-2.5 left-3.5"><Crown /></span>}
              </div>
              <span className={`max-w-14 truncate text-xs ${p.id === s.me.id ? "font-extrabold text-white" : "text-muted"}`}>
                {p.id === s.me.id ? "إنت" : p.name}
              </span>
            </div>
          ))}
          <div className="flex w-14 flex-col items-center gap-1">
            <span aria-hidden="true" className="h-[46px] w-[46px] rounded-full border-2 border-dashed border-line" />
            <span className="text-xs text-muted">ناطرين</span>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-base font-extrabold">{isAdmin ? "اختار أنواع الأسئلة" : `${admin?.name ?? "الأدمن"} عم يختار الأسئلة…`}</h2>
          {isAdmin ? <span className="text-[13px] text-muted">{sel.length} مختارة</span> : (
            <span className="flex items-center gap-1.5 text-[13px] text-mint"><span className="h-2 w-2 rounded-full bg-mint" />مباشر</span>
          )}
        </div>
        {isAdmin && (
          <span className="text-[13px] leading-relaxed text-muted">
            صحابك شايفين اختيارك هلأ.{free ? " باللعبة المجانية في أنواع محددة، والباقي بيفتح باللعب المدفوع." : ""}
          </span>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {s.categories.map((c) => {
            const locked = free && !c.is_free;
            const on = sel.includes(c.id);
            if (locked)
              return (
                <div key={c.id} aria-disabled="true" className="flex h-[46px] items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed border-line text-[15px] text-muted">
                  <Lock size={14} />{c.name}
                </div>
              );
            const cls = on ? "border-coral bg-coral font-extrabold text-navy" : "border-line bg-surf text-white";
            return isAdmin ? (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)}
                className={`h-[46px] rounded-[14px] border-2 text-[15px] transition ${cls}`}>{c.name}</button>
            ) : (
              <div key={c.id} className={`flex h-[46px] items-center justify-center rounded-[14px] border-2 text-[15px] ${cls}`}>{c.name}</div>
            );
          })}
        </div>
      </section>
      <ErrorLine text={a.err} />
      <div className="flex-1" />
      {isAdmin ? (
        <>
          {!canStart && (
            <span className="text-center text-[13px] text-muted">
              {s.players.length < 2 ? "ابعت اللينك لصحابك، لازم لاعبين اثنين على الأقل." : "اختار نوع أسئلة واحد على الأقل."}
            </span>
          )}
          <Btn disabled={!canStart || a.busy} onClick={() => a.run(() => call("start_game"))}>ابدأ اللعبة</Btn>
        </>
      ) : (
        <Btn variant="muted" disabled>بانتظار {admin?.name ?? "الأدمن"} يبلّش اللعبة</Btn>
      )}
    </Screen>
  );
}

export function IntroPhase({ s, left }: P) {
  const total = 3;
  const frac = left == null ? 1 : Math.min(1, Math.max(0, left / total));
  return (
    <Screen>
      <TopBar right={<Pill>{s.players.length} لاعبين</Pill>} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5 text-center" key={s.round}>
        <span className="text-base font-medium tracking-wide text-muted">استعدّوا!</span>
        <span className="font-display text-[56px] leading-tight">الجولة {roundName(s.round)}</span>
        <div className="kz-pop relative flex h-[220px] w-[220px] items-center justify-center">
          <svg width="220" height="220" viewBox="0 0 220 220" aria-hidden="true" className="absolute inset-0">
            <circle cx="110" cy="110" r="100" stroke="#1B2E52" strokeWidth="12" fill="none" />
            <circle cx="110" cy="110" r="100" stroke="#FF6B5B" strokeWidth="12" fill="none" strokeLinecap="round"
              strokeDasharray="628" strokeDashoffset={628 * (1 - frac)} transform="rotate(-90 110 110)" style={{ transition: "stroke-dashoffset .25s linear" }} />
          </svg>
          <span className="pt-4 font-display text-[150px] leading-none text-coral">{s.round}</span>
        </div>
        <span className="text-lg font-extrabold text-muted">من {s.total_rounds} جولات</span>
        <div className="mt-2.5 flex gap-1.5">{s.players.map((p) => <Avatar key={p.id} avatar={p.avatar} size={40} />)}</div>
      </div>
      <div className="text-center text-sm text-muted">{left ? `رح نبلّش خلال ${left} ثواني…` : "يلا!"}</div>
    </Screen>
  );
}

export function CategoryPhase({ s, left, isAdmin, call }: P) {
  const a = useAction();
  const admin = s.players.find((p) => p.id === s.admin_id);
  const cats = s.categories.filter((c) => s.selected_categories.includes(c.id));
  return (
    <Screen>
      <RoundBar s={s} left={left} />
      <h1 className="m-0 font-display text-[34px] font-normal leading-tight">
        {isAdmin ? "اختار نوع أسئلة الجولة" : `${admin?.name ?? "الأدمن"} عم يختار نوع الجولة…`}
      </h1>
      <p className="m-0 text-[15px] leading-relaxed text-muted">
        {isAdmin ? "اختيارك بيحدد سؤال هالجولة للكل." : "استنى ثواني، السؤال جاي."}
      </p>
      <div className="flex flex-col gap-2.5">
        {cats.map((c) =>
          isAdmin ? (
            <button key={c.id} type="button" disabled={a.busy} onClick={() => a.run(() => call("pick_category", { p_category: c.id }))}
              className="flex min-h-16 items-center justify-between rounded-2xl bg-surf px-[18px] text-lg font-extrabold text-white transition active:bg-coral active:text-navy">
              {c.name}
            </button>
          ) : (
            <div key={c.id} className="flex min-h-16 items-center rounded-2xl border-2 border-line px-[18px] text-lg font-extrabold text-muted">{c.name}</div>
          ),
        )}
      </div>
      <ErrorLine text={a.err} />
      <div className="flex-1" />
      {isAdmin && <Note>إذا ما اخترت قبل ما يخلص الوقت، منختار نوع عشوائي.</Note>}
    </Screen>
  );
}

export function AnswerPhase({ s, left, call }: P) {
  const a = useAction();
  const [answer, setAnswer] = useState("");
  const [lie, setLie] = useState("");
  const me = s.me;

  // 1) write the answer
  if (!me.answer)
    return (
      <Screen>
        <RoundBar s={s} left={left} />
        <QuestionCard s={s} />
        <Step n={1}>شو الجواب الصح برأيك؟</Step>
        <Field id="truth" label="جوابك" value={answer} onChange={setAnswer} placeholder="اكتب الجواب اللي بتعتقده صح" area autoFocus />
        <p className="m-0 text-sm text-muted">إذا طلع جوابك صح بتاخد نقطة.</p>
        <ErrorLine text={a.err} />
        <div className="flex-1" />
        <Btn disabled={a.busy || !answer.trim()} onClick={() => a.run(() => call("submit_answer", { p_answer: answer }))}>ثبّت جوابي</Btn>
      </Screen>
    );

  // 2a) correct: write a lie
  if (me.is_correct && !me.lie)
    return (
      <Screen>
        <RoundBar s={s} left={left} />
        <QuestionCard s={s} />
        <div className="kz-pop flex items-center gap-3 rounded-2xl border-2 border-mint bg-surf px-3.5 py-3">
          <svg width="36" height="36" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#7BE0AD" /><path d="M30 52 L45 67 L72 36" stroke="#12213F" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
          <span className="flex-1 text-lg font-extrabold text-mint">جوابك صح!</span>
          <span className="rounded-full bg-mint px-3 py-1.5 text-sm font-extrabold text-navy">+1 نقطة</span>
        </div>
        <Step n={2}>امحي جوابك واكتب كذبة مقنعة</Step>
        <Field id="lie" label="كذبتك" value={lie} onChange={setLie} placeholder="جواب غلط بس بيصدّقوه" area autoFocus />
        <Note>كل لاعب بيختار كذبتك = نقطة إلك.</Note>
        <ErrorLine text={a.err} />
        <div className="flex-1" />
        <Btn disabled={a.busy || !lie.trim()} onClick={() => a.run(() => call("submit_lie", { p_lie: lie }))}>ثبّت كذبتي</Btn>
      </Screen>
    );

  // 2b) locked (wrong answer, or lie already written): wait for the others
  return (
    <Screen>
      <RoundBar s={s} left={left} />
      <QuestionCard s={s} />
      <div className="kz-pop flex items-center gap-3 rounded-2xl border-2 border-line bg-surf px-3.5 py-3">
        <svg width="36" height="36" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#A9B6D3" /><path d="M30 52 L45 67 L72 36" stroke="#12213F" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
        <span className="flex-1 text-lg font-extrabold">{me.lie ? "تم تثبيت كذبتك" : "تم تثبيت جوابك"}</span>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">{me.lie ? "كذبتك" : "جوابك"}</span>
        <div className="flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 border-line bg-surf px-4">
          <span className="flex-1 text-lg font-extrabold">{me.lie ?? me.answer}</span><Lock size={18} />
        </div>
      </div>
      <Note>استنى لحد ما باقي اللاعبين يخلّصوا، وبعدها بيبلّش التصويت.</Note>
      <div className="flex-1" />
      <Progress s={s} field="done" label="خلّصوا" />
      <Btn variant="muted" disabled>بانتظار الباقي…</Btn>
    </Screen>
  );
}

export function VotePhase({ s, left, call }: P) {
  const a = useAction();
  const [pick, setPick] = useState<string | null>(null);
  const voted = s.me.vote;
  return (
    <Screen>
      <RoundBar s={s} left={left} />
      {s.question && <p className="m-0 text-xl font-extrabold leading-relaxed">{s.question.text}</p>}
      <p className="m-0 text-sm text-muted">واحد من هالأجوبة صح، والباقي كذب صحابك. اختار الصح.</p>
      <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="الأجوبة">
        {(s.options ?? []).map((o) => {
          if (o.mine)
            return (
              <div key={o.key} className="flex min-h-[58px] items-center justify-between rounded-2xl border-2 border-dashed border-line px-[18px] text-muted">
                <span className="text-[17px]">{o.text}</span><span className="text-[13px]">جوابك</span>
              </div>
            );
          const on = (voted ?? pick) === o.key;
          return (
            <button key={o.key} type="button" role="radio" aria-checked={on} disabled={!!voted}
              onClick={() => setPick(o.key)}
              className={`min-h-[58px] rounded-2xl border-2 px-[18px] text-right text-[17px] transition ${on ? "border-coral bg-coral font-extrabold text-navy" : "border-line bg-surf text-white"}`}>
              {o.text}
            </button>
          );
        })}
      </div>
      <ErrorLine text={a.err} />
      <div className="flex-1" />
      {voted ? (
        <>
          <Progress s={s} field="voted" label="صوّتوا" />
          <Btn variant="muted" disabled>بانتظار الباقي…</Btn>
        </>
      ) : (
        <Btn disabled={!pick || a.busy} onClick={() => a.run(() => call("cast_vote", { p_key: pick }))}>صوّت</Btn>
      )}
    </Screen>
  );
}

export function ResultsPhase({ s, left, isAdmin, call }: P) {
  const a = useAction();
  const players = usePlayers(s);
  const last = s.round >= s.total_rounds;
  return (
    <Screen className="gap-3.5">
      <RoundBar s={s} left={left} extra={false} />
      {s.question && <p className="m-0 text-[17px] font-extrabold leading-relaxed">{s.question.text}</p>}
      <div className="flex flex-col gap-2">
        {(s.results ?? []).map((o) => {
          const fooled = o.voters.length;
          return (
            <div key={o.key} className={`kz-fade flex min-h-[58px] items-center gap-2.5 rounded-[14px] border-2 px-3.5 py-2 ${o.is_truth ? "border-mint bg-mint text-navy" : "border-line bg-surf"}`}>
              <div className="flex flex-1 flex-col gap-1">
                <span className="text-base font-extrabold">{o.text}</span>
                {o.is_truth ? (
                  <span className="text-xs font-extrabold">الجواب الصح · +1 لكل واحد</span>
                ) : (
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    {o.authors.map((id) => (
                      <span key={id} className="flex items-center gap-1"><Avatar avatar={players[id]?.avatar} size={18} />{players[id]?.name}</span>
                    ))}
                    {fooled > 0 && <b className="text-coral">· +{fooled}</b>}
                  </span>
                )}
              </div>
              <div className="flex items-center pr-2" aria-label="مين صوّت">
                {o.voters.length ? o.voters.map((v) => (
                  <span key={v} className={`-mr-2 flex rounded-full ring-2 ${o.is_truth ? "ring-mint" : "ring-surf"}`}><Avatar avatar={players[v]?.avatar} size={30} name={players[v]?.name} /></span>
                )) : <span className="text-xs text-muted">ما حدا</span>}
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="m-0 text-[15px] font-extrabold">الترتيب</h2>
      <Ranking s={s} deltas={s.round_points} />
      <ErrorLine text={a.err} />
      <div className="flex-1" />
      {isAdmin ? (
        <Btn disabled={a.busy} onClick={() => a.run(() => call("next_round"))}>
          {last ? "النتيجة النهائية" : "الجولة التالية"}{left != null && <span className="text-sm font-medium opacity-70"> ({left})</span>}
        </Btn>
      ) : (
        <Btn variant="muted" disabled>{last ? "النتيجة النهائية" : "الجولة الجاية"} خلال {left ?? 0} ثانية</Btn>
      )}
    </Screen>
  );
}

export function FinalPhase({ s, isAdmin, call }: P) {
  const a = useAction();
  const sorted = [...s.players].sort((x, y) => y.score - x.score);
  const top = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === top && top > 0);
  const admin = s.players.find((p) => p.id === s.admin_id);
  return (
    <Screen>
      <TopBar right={<Pill>خلصت {s.total_rounds} جولات</Pill>} />
      <div className="kz-pop flex flex-col items-center gap-2 rounded-[22px] bg-surf p-5 text-center">
        <div className="flex -space-x-3 space-x-reverse">{(winners.length ? winners : sorted.slice(0, 1)).map((w) => <Avatar key={w.id} avatar={w.avatar} size={64} />)}</div>
        <span className="font-display text-[32px] leading-tight">
          {winners.length === 0 ? "تعادل!" : winners.length === 1 ? `${winners[0].id === s.me.id ? "إنت" : winners[0].name} فاز!` : `${winners.map((w) => w.name).join(" و")} فازوا!`}
        </span>
        <span className="text-[15px] text-muted">{top} نقطة</span>
        {winners.length > 0 && Number(s.prize) > 0 && (
          <span className="rounded-full bg-mint px-3.5 py-2 text-[15px] font-extrabold text-navy">+{s.prize} دينار على الرصيد</span>
        )}
      </div>
      <Ranking s={s} />
      <ErrorLine text={a.err} />
      <div className="flex-1" />
      {isAdmin ? (
        <div className="flex flex-col gap-2.5">
          <Btn disabled={a.busy} onClick={() => a.run(() => call("replay"))}>
            <span>العب مرة كمان</span>
            {!s.next_game_free && s.payments_enabled && <span className="opacity-80">· {s.price} دينار</span>}
          </Btn>
          <span className="text-center text-[13px] leading-relaxed text-muted">الغرفة بتضل مفتوحة وصحابك بيستنوك.</span>
        </div>
      ) : (
        <Btn variant="muted" disabled>بانتظار {admin?.name ?? "الأدمن"} يبلّش لعبة جديدة</Btn>
      )}
      <Link href="/" className="text-center text-sm text-muted">الرئيسية</Link>
    </Screen>
  );
}
