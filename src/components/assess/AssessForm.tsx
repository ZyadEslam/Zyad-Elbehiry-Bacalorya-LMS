"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PublicQ } from "@/lib/assess";
import Ring from "@/components/ui/Ring";

type Result = { score: number; total: number; selfScore: number; selfMax: number; pct: number; details: { ok: boolean | null; got: any; exp: any; pts: number; max: number; why?: string }[] };
type Props = { kind: "homework" | "exam"; id: number; questions: PublicQ[]; minutes?: number; backHref: string; backLabel: string; nextHref?: string; nextLabel?: string };
const two = (n: number) => String(n).padStart(2, "0");
const LABEL: Record<string, string> = { tf: "صح أم خطأ", mcq: "اختر الإجابة الصحيحة", fill: "أكمل من البنك", term: "اكتب المصطلح", essay: "سؤال مقالي" };

function shuffle<T>(a: T[], seed: number) { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

export default function AssessForm({ kind, id, questions, minutes, backHref, backLabel, nextHref, nextLabel }: Props) {
  const router = useRouter();
  const [ans, setAns] = useState<Record<string, any>>({});
  const [self, setSelf] = useState<Record<string, number>>({});
  const [stage, setStage] = useState<"answer" | "selfcheck" | "result">("answer");
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [left, setLeft] = useState(minutes ? minutes * 60 : 0);
  const start = useRef(Date.now());
  const banks = useMemo(() => questions.map((q, i) => (q.type === "fill" ? shuffle(q.bank, id * 31 + i * 7 + 3) : [])), [questions, id]);
  const essays = questions.map((q, i) => ({ q, i })).filter((x) => x.q.type === "essay");
  const answered = questions.filter((q, i) => { const a = ans[String(i)]; if (q.type === "fill") return Array.isArray(a) && a.filter(Boolean).length === q.n; if (q.type === "essay") return !!a; return a !== undefined && a !== ""; }).length;

  const submit = async (force = false) => {
    if (busy) return; setBusy(true); setErr("");
    try {
      const body = { [kind === "homework" ? "sessionNum" : "examId"]: id, answers: ans, self, durationSec: Math.round((Date.now() - start.current) / 1000) };
      const r = await fetch(`/api/${kind}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error || "حصل خطأ"); if (r.status === 409) setTimeout(() => router.push(backHref), 1500); return; }
      setRes(j); setStage("result"); window.scrollTo({ top: 0, behavior: "smooth" }); router.refresh();
    } catch { setErr("تعذّر الاتصال بالخادم"); } finally { setBusy(false); }
  };
  const goSelf = () => { if (essays.length) { setStage("selfcheck"); window.scrollTo({ top: 0, behavior: "smooth" }); } else submit(); };

  // exam timer + leave guard
  useEffect(() => {
    if (!minutes || stage === "result") return;
    const t = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(t); submit(true); return 0; } return s - 1; }), 1000);
    return () => clearInterval(t);
  }, [minutes, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stage === "result") return;
    const h = (e: BeforeUnloadEvent) => { if (answered > 0) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h);
  }, [answered, stage]);

  const set = (i: number, v: any) => setAns((a) => ({ ...a, [String(i)]: v }));
  const setFill = (i: number, k: number, v: string) => setAns((a) => { const arr = Array.isArray(a[String(i)]) ? [...a[String(i)]] : []; arr[k] = v; return { ...a, [String(i)]: arr }; });

  /* ───────── result view ───────── */
  if (stage === "result" && res) {
    const final = res.score + res.selfScore, finalMax = res.total + res.selfMax;
    return (
      <div className="space-y-8">
        <div className="panel grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center" data-reveal>
          <Ring pct={Math.round((final / Math.max(1, finalMax)) * 100)} size={132} sub={kind === "exam" ? "exam" : "homework"} />
          <div>
            <div className="eyebrow">Result</div>
            <h2 className="mt-1 text-[30px] font-black leading-tight">{res.pct >= 85 ? "ممتاز — مستوى امتحان" : res.pct >= 65 ? "كويس — راجع الأخطاء بالأسفل" : "محتاج مراجعة — ارجع للجلسة وحاول تاني"}</h2>
            <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
              <div><div className="eyebrow">Auto-graded</div><div className="text-[24px] font-black" dir="ltr">{res.score} <span className="text-[#bbb]">/ {res.total}</span></div></div>
              {res.selfMax > 0 && <div><div className="eyebrow">Essay self-check</div><div className="text-[24px] font-black" dir="ltr">{res.selfScore} <span className="text-[#bbb]">/ {res.selfMax}</span></div></div>}
              <div><div className="eyebrow">Final</div><div className="text-[24px] font-black text-brand" dir="ltr">{final} <span className="text-[#bbb]">/ {finalMax}</span></div></div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={backHref} className="btn-ghost">{backLabel}</Link>
              {kind === "homework" && <button className="btn-dark" onClick={() => { setAns({}); setSelf({}); setRes(null); setStage("answer"); start.current = Date.now(); window.scrollTo(0, 0); }}>محاولة جديدة</button>}
              {nextHref && <Link href={nextHref} className="btn-primary">{nextLabel}</Link>}
            </div>
          </div>
        </div>
        <section className="space-y-3">
          <div className="hd2" data-reveal><div><h2>مراجعة الإجابات</h2><div className="en">Review — correct answers &amp; why</div></div></div>
          {questions.map((q, i) => {
            const d = res.details[i]; const tone = d.ok === true ? "border-emerald-200 bg-emerald-50/40" : d.ok === false ? "border-red-200 bg-red-50/40" : "border-[#e6e6e6] bg-white";
            return (
              <div key={i} className={`rounded-2xl border p-5 ${tone}`} data-reveal>
                <div className="flex items-start gap-4">
                  <span className="mono text-[22px] font-black leading-none text-[#c9c9c9]">{two(i + 1)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="eyebrow">{LABEL[q.type]} · {d.pts}/{d.max}</div>
                    <p className="mt-1 text-[16px] font-extrabold leading-relaxed">{q.type === "fill" ? q.text.replace(/\[(\d)\]/g, "(____)") : q.q}</p>
                    <div className="mt-3 grid gap-2 text-[14px] sm:grid-cols-2">
                      <div className="rounded-xl bg-white/70 p-3"><div className="eyebrow">Your answer</div><div className="mt-1 font-bold">{fmtAnswer(q, d.got)}</div></div>
                      <div className="rounded-xl bg-white/70 p-3"><div className="eyebrow">{q.type === "essay" ? "Model answer" : "Correct answer"}</div><div className="mt-1 font-bold leading-relaxed">{fmtExpected(q, d.exp)}</div></div>
                    </div>
                    {d.why && <p className="mt-3 border-r-4 border-brand pr-3 text-[14px] font-bold text-[#444]">ليه؟ {d.why}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  /* ───────── self-check view ───────── */
  if (stage === "selfcheck") {
    return (
      <div className="space-y-6">
        <div className="panel p-6" data-reveal>
          <div className="eyebrow">Essay self-check</div>
          <h2 className="mt-1 text-[26px] font-black">قيّم إجابتك المقالية بنفسك</h2>
          <p className="mt-2 text-[15px] font-bold text-[#555]">إجاباتك اتقفلت. قارن اللي كتبته بالإجابة النموذجية بأمانة، وحدّد الدرجة اللي تستحقها. التقييم ده بيظهر للمدرّس منفصل عن الدرجة الآلية.</p>
        </div>
        {essays.map(({ q, i }) => q.type === "essay" && (
          <div key={i} className="panel p-5" data-reveal>
            <div className="flex items-start gap-4">
              <span className="mono text-[22px] font-black leading-none text-[#c9c9c9]">{two(i + 1)}</span>
              <div className="flex-1">
                <p className="text-[16px] font-extrabold leading-relaxed">{q.q}</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-[#e6e6e6] p-3"><div className="eyebrow">Your answer</div><p className="mt-1 whitespace-pre-wrap text-[14px] font-bold leading-relaxed">{ans[String(i)] || <span className="text-[#aaa]">— لم تكتب إجابة —</span>}</p></div>
                  <div className="rounded-xl border border-brand/40 bg-red-50/30 p-3"><div className="eyebrow">Model answer</div><p className="mt-1 text-[14px] font-bold leading-relaxed">{q.model}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="eyebrow">Self score</span>
                  {Array.from({ length: q.marks + 1 }, (_, k) => k).map((k) => <button key={k} type="button" onClick={() => setSelf((s) => ({ ...s, [String(i)]: k }))} className={`mono h-9 min-w-9 rounded-full border px-3 text-[13px] font-black transition ${self[String(i)] === k ? "border-brand bg-brand text-white" : "border-[#dcdcdc] bg-white hover:border-[#111]"}`}>{k}</button>)}
                  <span className="tick">/ {q.marks}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
        {err && <p className="font-bold text-brand">{err}</p>}
        <div className="flex flex-wrap gap-2" data-reveal>
          <span className="tick self-center">answers are locked at this step</span>
          <button className="btn-primary" disabled={busy} onClick={() => submit()}>{busy ? "جاري التصحيح…" : "تسليم وتصحيح"}</button>
        </div>
      </div>
    );
  }

  /* ───────── answer view ───────── */
  return (
    <div className="space-y-5">
      <div className="sticky top-[57px] z-20 -mx-4 border-b border-[#e6e6e6] bg-[var(--bg)]/95 px-4 py-2.5 backdrop-blur md:top-[61px]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="flex items-center gap-3"><div className="h-1.5 w-40 overflow-hidden rounded-full bg-[#e6e6e6]"><div className="h-full bg-brand transition-all" style={{ width: `${(answered / questions.length) * 100}%` }} /></div><span className="tick" dir="ltr">{answered} / {questions.length}</span></div>
          {minutes ? <span className={`mono text-[18px] font-black tabular-nums ${left < 120 ? "text-brand" : ""}`} dir="ltr">{Math.floor(left / 60)}:{two(left % 60)}</span> : <span className="eyebrow">Retakes allowed · best score kept</span>}
        </div>
      </div>

      {questions.map((q, i) => (
        <div key={i} className="panel p-5" data-reveal>
          <div className="flex items-start gap-4">
            <span className="mono text-[24px] font-black leading-none text-[#c9c9c9]">{two(i + 1)}</span>
            <div className="min-w-0 flex-1">
              <div className="eyebrow">{LABEL[q.type]}{q.type === "essay" ? ` · ${q.marks} marks` : ""}</div>
              {q.type === "tf" && (<>
                <p className="mt-1 text-[16.5px] font-extrabold leading-relaxed">{q.q}</p>
                <div className="mt-3 flex gap-2">{[[true, "صح"], [false, "خطأ"]].map(([v, l]) => <button key={String(v)} type="button" onClick={() => set(i, v)} className={`rounded-full border px-6 py-2 text-[14px] font-black transition ${ans[String(i)] === v ? "border-[#111] bg-[#111] text-white" : "border-[#dcdcdc] bg-white hover:border-[#111]"}`}>{l as string}</button>)}</div>
              </>)}
              {q.type === "mcq" && (<>
                <p className="mt-1 text-[16.5px] font-extrabold leading-relaxed">{q.q}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">{q.opts.map((o, j) => <button key={j} type="button" onClick={() => set(i, j)} className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-right text-[14px] font-bold transition ${ans[String(i)] === j ? "border-[#111] bg-[#111] text-white" : "border-[#dcdcdc] bg-white hover:border-[#111]"}`}><span className={`mono text-[12px] font-black ${ans[String(i)] === j ? "text-white/70" : "text-[#aaa]"}`}>{String.fromCharCode(65 + j)}</span>{o}</button>)}</div>
              </>)}
              {q.type === "fill" && (<>
                <p className="mt-1 text-[16.5px] font-extrabold leading-[2.3]">
                  {q.text.split(/\[(\d+)\]/).map((p, k) => k % 2 ? (
                    <select key={k} value={(ans[String(i)] ?? [])[Number(p) - 1] ?? ""} onChange={(e) => setFill(i, Number(p) - 1, e.target.value)} className="mx-1 inline-block rounded-lg border border-[#dcdcdc] bg-white px-2 py-1 text-[14px] font-black text-brand focus:border-brand focus:outline-none">
                      <option value="">— {p} —</option>{banks[i].map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>) : <React.Fragment key={k}>{p}</React.Fragment>)}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5"><span className="eyebrow ml-2">Word bank</span>{banks[i].map((b) => <span key={b} className="rounded-full border border-[#e6e6e6] bg-[#fafafa] px-3 py-0.5 text-[12.5px] font-bold">{b}</span>)}</div>
              </>)}
              {q.type === "term" && (<>
                <p className="mt-1 text-[16.5px] font-extrabold leading-relaxed">{q.q}</p>
                <input value={ans[String(i)] ?? ""} onChange={(e) => set(i, e.target.value)} placeholder="اكتب المصطلح بالعربي أو الإنجليزي" className="mt-3 w-full rounded-xl border border-[#dcdcdc] bg-white px-4 py-2.5 text-[15px] font-bold focus:border-brand focus:outline-none sm:max-w-md" />
              </>)}
              {q.type === "essay" && (<>
                <p className="mt-1 text-[16.5px] font-extrabold leading-relaxed">{q.q}</p>
                <textarea value={ans[String(i)] ?? ""} onChange={(e) => set(i, e.target.value)} rows={5} placeholder="اكتب إجابتك بنقاط واضحة زي الامتحان…" className="mt-3 w-full rounded-xl border border-[#dcdcdc] bg-white px-4 py-3 text-[15px] font-bold leading-relaxed focus:border-brand focus:outline-none" />
              </>)}
            </div>
          </div>
        </div>
      ))}

      {err && <p className="font-bold text-brand">{err}</p>}
      <div className="panel flex flex-wrap items-center justify-between gap-3 p-5" data-reveal>
        <div className="text-[14px] font-bold text-[#555]">{answered < questions.length ? `باقي ${questions.length - answered} سؤال من غير إجابة` : "كل الأسئلة متجاوبة — جاهز للتصحيح"}</div>
        <div className="flex gap-2"><Link href={backHref} className="btn-ghost">{backLabel}</Link><button className="btn-primary" disabled={busy} onClick={() => { if (answered < questions.length && !confirm("في أسئلة من غير إجابة. تسلّم على أي حال؟")) return; goSelf(); }}>{essays.length ? "التالي: تقييم المقالي" : "تسليم وتصحيح"}</button></div>
      </div>
    </div>
  );
}
function fmtAnswer(q: PublicQ, got: any) {
  if (got === undefined || got === null || got === "" || (Array.isArray(got) && !got.filter(Boolean).length)) return <span className="text-[#aaa]">— لا إجابة —</span>;
  if (q.type === "tf") return got ? "صح" : "خطأ";
  if (q.type === "mcq") return q.opts[Number(got)] ?? String(got);
  if (q.type === "fill") return (got as string[]).map((g, k) => `(${k + 1}) ${g || "—"}`).join("  ");
  return <span className="whitespace-pre-wrap">{String(got)}</span>;
}
function fmtExpected(q: PublicQ, exp: any) {
  if (q.type === "tf") return exp ? "صح" : "خطأ";
  if (q.type === "mcq") return q.opts[Number(exp)];
  if (q.type === "fill") return (exp as string[]).map((g, k) => `(${k + 1}) ${g}`).join("  ");
  return String(exp);
}
