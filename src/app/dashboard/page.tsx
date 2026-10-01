/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CHAPTERS, SESSIONS, slideCount, two } from "@/lib/content";
import { EXAMS, getHomework } from "@/lib/assess";
import Nav from "@/components/ui/Nav";
import Footer from "@/components/ui/Footer";
import Reveal from "@/components/ui/Reveal";
import Ring from "@/components/ui/Ring";

export const dynamic = "force-dynamic";
const fmt = (sec: number) => sec < 60 ? `${sec}s` : sec < 3600 ? `${Math.round(sec / 60)}m` : `${(sec / 3600).toFixed(1)}h`;

export default async function Dashboard() {
  const user = await getSessionUser(); if (!user) redirect("/login");
  const [rows, hw, ex] = await Promise.all([
    prisma.progress.findMany({ where: { userId: user.id } }),
    prisma.homeworkAttempt.findMany({ where: { userId: user.id } }),
    prisma.examAttempt.findMany({ where: { userId: user.id } }),
  ]);
  const byNum = Object.fromEntries(rows.map((r) => [r.sessionNum, r]));
  const hwBest: Record<number, { v: number; m: number; n: number }> = {};
  for (const a of hw) { const v = a.score + a.selfScore, m = a.total + a.selfMax; const c = hwBest[a.sessionNum]; hwBest[a.sessionNum] = { v: Math.max(c?.v ?? 0, v), m, n: (c?.n ?? 0) + 1 }; }
  const exBy = Object.fromEntries(ex.map((a) => [a.examId, a]));
  const done = rows.filter((r) => r.completed).length;
  const totalTime = rows.reduce((a, r) => a + r.timeSpentSec, 0);
  const overall = Math.round(SESSIONS.reduce((a, s) => { const r = byNum[s.num]; return a + (r ? Math.min(1, r.maxSlide / (slideCount(s) - 1)) : 0); }, 0) / SESSIONS.length * 100);
  const resume = SESSIONS.find((s) => !byNum[s.num]?.completed) ?? SESSIONS[0];
  const rr = byNum[resume.num];
  const hwDone = Object.keys(hwBest).length;
  const hwAvg = hwDone ? Math.round(Object.values(hwBest).reduce((a, c) => a + c.v / c.m, 0) / hwDone * 100) : null;

  return (<div className="flex min-h-screen flex-col">
    <Nav user={user} />
    <div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[420px]" />
    <Reveal className="mx-auto w-full max-w-6xl flex-1 space-y-14 px-4 pb-8 pt-10">
      {/* hero */}
      <section className="grid items-stretch gap-6 lg:grid-cols-[1fr_320px]" data-reveal>
        <div className="panel relative overflow-hidden">
          <div className="grid md:grid-cols-[1fr_300px]">
            <div className="p-6 md:p-8">
              <div className="eyebrow">Continue · Session {two(resume.num)} · {CHAPTERS[String(resume.chapter)].en}</div>
              <h1 className="mt-2 text-[32px] font-black leading-[1.15] md:text-[40px]">أهلًا {user.name.replace(/^(Eng\.?|م\.|أ\.|د\.)\s*/i, "").split(" ")[0]}، <span className="text-brand">كمّل</span> من حيث وقفت</h1>
              <div className="mt-3 text-[20px] font-black">{resume.title}</div>
              <div className="tick mt-1" dir="ltr">{rr ? `slide ${rr.lastSlide + 1} / ${slideCount(resume)} · ${fmt(rr.timeSpentSec)}` : `${slideCount(resume)} slides · not started`}</div>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href={`/session/${resume.num}`} className="btn-primary">{rr ? "كمّل الجلسة" : "ابدأ الجلسة"}</Link>
                <Link href={`/session/${resume.num}/homework`} className="btn-ghost">واجب الجلسة</Link>
              </div>
            </div>
            {resume.cover && <div className="relative hidden min-h-[220px] md:block"><img src={resume.cover} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-white to-transparent" /></div>}
          </div>
        </div>
        <div className="panel flex items-center gap-6 p-6">
          <Ring pct={overall} size={116} sub="overall" />
          <div className="space-y-3">
            <div><div className="eyebrow">Completed</div><div className="text-[24px] font-black leading-none" dir="ltr">{done}<span className="text-[#bbb]"> / {SESSIONS.length}</span></div></div>
            <div><div className="eyebrow">Homework avg</div><div className="text-[24px] font-black leading-none" dir="ltr">{hwAvg === null ? "—" : `${hwAvg}%`}<span className="text-[#bbb] text-[14px]"> · {hwDone}/14</span></div></div>
            <div><div className="eyebrow">Study time</div><div className="text-[24px] font-black leading-none" dir="ltr">{fmt(totalTime)}</div></div>
          </div>
        </div>
      </section>

      {Object.entries(CHAPTERS).map(([cn, ch]) => {
        const exam = EXAMS.find((e) => e.id === Number(cn)); const ea = exam && exBy[exam.id];
        const chSessions = SESSIONS.filter((s) => String(s.chapter) === cn);
        const chDone = chSessions.every((s) => byNum[s.num]?.completed);
        return (
        <section key={cn} className="space-y-5">
          <div className="hd2" data-reveal>
            <div className="flex items-end gap-4"><span className="num">{two(Number(cn))}</span><div><h2>{ch.name}</h2><div className="en">{ch.en} · {chSessions.length} sessions · 1 exam</div></div></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {chSessions.map((s) => {
              const r = byNum[s.num]; const total = slideCount(s); const pct = r ? Math.round(Math.min(1, r.maxSlide / (total - 1)) * 100) : 0; const h = hwBest[s.num]; const hq = getHomework(s.num)?.length ?? 0;
              return (
                <div key={s.num} className="group panel relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-[#111] hover:shadow-[0_24px_40px_-24px_rgba(0,0,0,.35)]" data-reveal>
                  <Link href={`/session/${s.num}`} className="relative block aspect-[16/8] overflow-hidden bg-[#f3f3f3]">
                    {s.cover && <img src={s.cover} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />}
                    <span className="mono absolute right-3 top-3 rounded-md bg-white/90 px-2 py-0.5 text-[12px] font-black tracking-widest text-[#111]">{two(s.num)}</span>
                    {r?.completed && <span className="absolute left-3 top-3 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">مكتملة</span>}
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <Link href={`/session/${s.num}`}><h3 className="text-[17.5px] font-black leading-snug hover:text-brand">{s.title}</h3></Link>
                    <p className="eyebrow mt-1 normal-case tracking-normal">{s.en}</p>
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-[11.5px] font-extrabold">
                        <span className={r?.completed ? "text-emerald-700" : r ? "text-[#8a5a00]" : "text-[#8a8a8a]"}>{r?.completed ? "الشرح مكتمل" : r ? "جارية" : "لم تبدأ"}</span>
                        <span className="tick" dir="ltr">{total} slides{r ? ` · ${fmt(r.timeSpentSec)}` : ""} · {pct}%</span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-[#eee]"><div className={`h-1 ${r?.completed ? "bg-emerald-500" : "bg-brand"}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#f0f0f0] pt-3">
                      <Link href={`/session/${s.num}/homework`} className="text-[13px] font-black hover:text-brand">الواجب <span className="tick">· {hq} Q</span></Link>
                      {h ? <span className={`mono text-[13px] font-black ${h.v / h.m >= 0.85 ? "text-emerald-700" : h.v / h.m >= 0.6 ? "text-[#8a5a00]" : "text-brand"}`} dir="ltr">{h.v}/{h.m} · ×{h.n}</span> : <span className="tick">not attempted</span>}
                    </div>
                  </div>
                </div>
              );
            })}
            {exam && (
              <Link href={`/exam/${exam.id}`} className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#111] bg-[#111] p-5 text-white transition hover:-translate-y-0.5" data-reveal>
                <div>
                  <div className="flex items-start justify-between"><span className="mono text-[12px] font-black tracking-widest text-white/50">EXAM {two(exam.id)}</span><span className="mono text-[12px] font-black text-white/50">{exam.minutes} MIN</span></div>
                  <h3 className="mt-6 text-[22px] font-black leading-snug">امتحان الفصل {exam.id}</h3>
                  <p className="mt-1 text-[13px] font-bold text-white/60">{exam.q.length} سؤال · بعد الجلسة {exam.after} · محاولة واحدة</p>
                </div>
                <div className="mt-6 flex items-end justify-between">
                  {ea ? <div><div className="eyebrow !text-white/50">Your score</div><div className="mono text-[30px] font-black leading-none text-brand" dir="ltr">{ea.score + ea.selfScore}<span className="text-white/40">/{ea.total + ea.selfMax}</span></div></div>
                      : <div><div className="eyebrow !text-white/50">{chDone ? "Ready" : "Recommended after"}</div><div className="text-[15px] font-black">{chDone ? "جاهز للامتحان" : `إكمال جلسات الفصل ${cn}`}</div></div>}
                  <span className="rounded-full border border-white/25 px-4 py-1.5 text-[13px] font-black transition group-hover:border-brand group-hover:bg-brand">{ea ? "عرض النتيجة" : "ادخل"}</span>
                </div>
              </Link>
            )}
          </div>
        </section>); })}
    </Reveal>
    <Footer />
  </div>);
}
