import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SESSIONS, slideCount, ONLINE_WINDOW_MS } from "@/lib/content";
import Nav from "@/components/ui/Nav";
import Footer from "@/components/ui/Footer";
import Reveal from "@/components/ui/Reveal";
import Ring from "@/components/ui/Ring";
import { EXAMS } from "@/lib/assess";
export const dynamic = "force-dynamic";
const fmt = (sec: number) => sec < 60 ? `${sec}s` : sec < 3600 ? `${Math.round(sec / 60)}m` : `${(sec / 3600).toFixed(1)}h`;
const two = (n: number) => String(n).padStart(2, "0");
export default async function Student({ params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser(); if (!me || me.role !== "ADMIN") redirect("/dashboard");
  const { id } = await params;
  const u = await prisma.user.findUnique({ where: { id }, include: { progress: true, quizResults: true, homework: { orderBy: { createdAt: "desc" } }, exams: true } }); if (!u) notFound();
  const by = Object.fromEntries(u.progress.map((p) => [p.sessionNum, p]));
  const online = !!u.lastSeenAt && Date.now() - u.lastSeenAt.getTime() < ONLINE_WINDOW_MS;
  const qc = u.quizResults.filter((q) => q.correct).length, qt = u.quizResults.length;
  const overall = Math.round(SESSIONS.reduce((a, s) => { const r = by[s.num]; return a + (r ? Math.min(1, r.maxSlide / (slideCount(s) - 1)) : 0); }, 0) / SESSIONS.length * 100);
  return (<div className="flex min-h-screen flex-col">
    <Nav user={me} />
    <div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
    <Reveal className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 pb-8 pt-10">
      <div className="flex gap-4 text-sm font-extrabold text-[#666]" data-reveal><Link href="/admin/users" className="hover:text-brand">← كل المستخدمين</Link><Link href="/admin/results" className="hover:text-brand">كل النتائج</Link></div>
      <div className="panel flex flex-wrap items-center justify-between gap-6 p-6" data-reveal>
        <div className="flex items-center gap-5"><Ring pct={overall} size={96} stroke={8} sub="overall" /><div><div className="eyebrow">{u.role} · @{u.username}</div><h1 className="text-[28px] font-black leading-none">{u.name}</h1>{online && <span className="badge mt-2 bg-emerald-50 text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> متصل الآن</span>}</div></div>
        <div className="grid w-full grid-cols-3 gap-6 sm:w-auto">
          {[["Completed", `${u.progress.filter((p) => p.completed).length}/${SESSIONS.length}`], ["Study time", fmt(u.progress.reduce((a, p) => a + p.timeSpentSec, 0))], ["Quiz", qt ? `${Math.round(qc / qt * 100)}%` : "—"]].map(([l, v]) => <div key={l}><div className="eyebrow">{l}</div><div className="text-[24px] font-black leading-none" dir="ltr">{v}</div></div>)}
        </div>
      </div>
      <div className="panel divide-y divide-[#f0f0f0]" data-reveal>
        {SESSIONS.map((s) => { const p = by[s.num]; const total = slideCount(s); const pct = p ? Math.round(Math.min(1, p.maxSlide / (total - 1)) * 100) : 0; const sq = u.quizResults.filter((q) => q.sessionNum === s.num); return (
          <div key={s.num} className="grid grid-cols-[2.5rem_2.5rem_1fr_auto] items-center gap-4 px-5 py-3.5 text-sm">
            <span className="mono text-[20px] font-black text-[#ccc]">{two(s.num)}</span>
            <span className="tick text-center leading-tight" dir="ltr">{(() => { const h = u.homework.filter((a) => a.sessionNum === s.num); if (!h.length) return "hw —"; const best = Math.max(...h.map((a) => a.score + a.selfScore)); return <><b className="text-[#111]">{best}/{h[0].total + h[0].selfMax}</b><br />hw ×{h.length}</>; })()}</span>
            <div className="min-w-0"><div className="truncate font-extrabold">{s.title}</div><div className="mt-1.5 h-1 rounded-full bg-[#eee]"><div className={`h-1 rounded-full ${p?.completed ? "bg-emerald-500" : "bg-brand"}`} style={{ width: `${pct}%` }} /></div></div>
            <div className="tick text-left leading-relaxed" dir="ltr"><div>{pct}% · slide {p ? p.lastSlide + 1 : 0}/{total}</div><div>{p ? fmt(p.timeSpentSec) : "—"}{sq.length ? ` · quiz ${sq.filter((q) => q.correct).length}/${sq.length}` : ""}</div></div>
          </div>); })}
      </div>
      <div className="panel p-5" data-reveal>
        <h2 className="mb-3 text-[17px] font-black">امتحانات الفصول</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{EXAMS.map((e) => { const a = u.exams.find((x) => x.examId === e.id); return <div key={e.id} className="rounded-xl border border-[#e6e6e6] p-4"><div className="eyebrow">Exam {two(e.id)}</div>{a ? <><div className="mono mt-1 text-[24px] font-black" dir="ltr">{a.score + a.selfScore}<span className="text-[#bbb]">/{a.total + a.selfMax}</span></div><div className="tick">auto {a.score}/{a.total} · self {a.selfScore}/{a.selfMax} · {a.createdAt.toLocaleDateString("ar-EG")}</div></> : <div className="mt-1 text-[14px] font-bold text-[#999]">لم يُسلَّم</div>}</div>; })}</div>
      </div>
    </Reveal>
    <Footer />
  </div>);
}
