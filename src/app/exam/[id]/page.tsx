import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CHAPTERS, SESSIONS, two } from "@/lib/content";
import { getExam, publicQuestions, grade } from "@/lib/assess";
import Nav from "@/components/ui/Nav";
import Footer from "@/components/ui/Footer";
import Reveal from "@/components/ui/Reveal";
import Ring from "@/components/ui/Ring";
import AssessForm from "@/components/assess/AssessForm";
export const dynamic = "force-dynamic";

export default async function ExamPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ start?: string }> }) {
  const user = await getSessionUser(); if (!user) redirect("/login");
  const { id } = await params; const { start } = await searchParams; const ex = getExam(Number(id)); if (!ex) notFound();
  const ch = CHAPTERS[String(ex.id)];
  const prev = await prisma.examAttempt.findUnique({ where: { userId_examId: { userId: user.id, examId: ex.id } } });
  const counts = ex.q.reduce<Record<string, number>>((m, q) => ((m[q.type] = (m[q.type] || 0) + 1), m), {});
  const head = (
    <div data-reveal>
      <div className="eyebrow">Chapter exam {two(ex.id)} · {ch.en} · {ex.minutes} min</div>
      <h1 className="mt-1 text-[34px] font-black leading-tight">{ex.title}</h1>
    </div>
  );
  if (prev) {
    const r = grade(ex.q, JSON.parse(prev.answers).a, JSON.parse(prev.answers).s);
    const final = prev.score + prev.selfScore, max = prev.total + prev.selfMax;
    return (<div className="flex min-h-screen flex-col"><Nav user={user} /><div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
      <Reveal className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 pb-8 pt-10">
        {head}
        <div className="panel grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center" data-reveal>
          <Ring pct={Math.round((final / Math.max(1, max)) * 100)} size={132} sub="exam" />
          <div><div className="eyebrow">Submitted · {prev.createdAt.toLocaleDateString("ar-EG")}</div><h2 className="mt-1 text-[26px] font-black">تم تسليم الامتحان — محاولة واحدة فقط</h2>
            <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2"><div><div className="eyebrow">Auto</div><div className="text-[22px] font-black" dir="ltr">{prev.score}/{prev.total}</div></div><div><div className="eyebrow">Essay self-check</div><div className="text-[22px] font-black" dir="ltr">{prev.selfScore}/{prev.selfMax}</div></div><div><div className="eyebrow">Final</div><div className="text-[22px] font-black text-brand" dir="ltr">{final}/{max}</div></div></div>
            <p className="mt-3 text-[13.5px] font-bold text-[#666]">لو محتاج إعادة، اطلب من المدرّس يفتح الامتحان من لوحة التحكم.</p>
            <div className="mt-4 flex gap-2"><Link href="/dashboard" className="btn-ghost">الجلسات</Link></div></div>
        </div>
        <section className="space-y-3"><div className="hd2" data-reveal><div><h2>مراجعة الإجابات</h2><div className="en">Review</div></div></div>
          {ex.q.map((q, i) => { const d = r.details[i]; const tone = d.ok === true ? "border-emerald-200 bg-emerald-50/40" : d.ok === false ? "border-red-200 bg-red-50/40" : "border-[#e6e6e6] bg-white"; return (
            <div key={i} className={`rounded-2xl border p-5 ${tone}`} data-reveal><div className="flex items-start gap-4"><span className="mono text-[22px] font-black text-[#c9c9c9]">{two(i + 1)}</span><div className="flex-1"><div className="eyebrow">{d.pts}/{d.max}</div><p className="mt-1 text-[15.5px] font-extrabold leading-relaxed">{q.type === "fill" ? q.text.replace(/\[(\d)\]/g, "(____)") : q.q}</p>
              <div className="mt-2 text-[13.5px] font-bold text-[#444]"><span className="eyebrow">Correct:</span> {q.type === "tf" ? (q.ans ? "صح" : "خطأ") : q.type === "mcq" ? q.opts[q.ans] : q.type === "fill" ? q.answers.join(" · ") : q.type === "term" ? q.accept[0] : q.model}</div>
              {"why" in q && q.why && <p className="mt-2 border-r-4 border-brand pr-3 text-[13.5px] font-bold text-[#444]">ليه؟ {q.why}</p>}</div></div></div>); })}
        </section>
      </Reveal><Footer /></div>);
  }
  if (start !== "1") {
    const lessons = SESSIONS.filter((s) => ex.lessons.includes(s.num));
    return (<div className="flex min-h-screen flex-col"><Nav user={user} /><div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
      <Reveal className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 pb-8 pt-10">
        {head}
        <div className="grid gap-6 md:grid-cols-[1fr_300px]">
          <div className="panel p-6" data-reveal>
            <h2 className="text-[20px] font-black">تعليمات الامتحان</h2>
            <ol className="mt-3 list-inside list-decimal space-y-2 text-[15px] font-bold leading-relaxed text-[#444]">
              <li>الوقت {ex.minutes} دقيقة من لحظة الضغط على «ابدأ». لما الوقت يخلص بيتسلّم تلقائيًا.</li>
              <li><b className="text-[#111]">محاولة واحدة فقط</b> — متقفلش الصفحة قبل التسليم.</li>
              <li>{ex.q.length} سؤال: {counts.mcq} اختياري · {counts.tf} صح/خطأ · {counts.fill} أكمل · {counts.term} مصطلح · {counts.essay} مقالي ({ex.q.filter((q) => q.type === "essay").reduce((a, q) => a + (q.type === "essay" ? q.marks : 0), 0)} درجات بتقييم ذاتي).</li>
              <li>التصحيح فوري، والنتيجة بتظهر للمدرّس.</li>
            </ol>
            <Link href={`/exam/${ex.id}?start=1`} className="btn-primary mt-6">ابدأ الامتحان</Link>
          </div>
          <div className="panel p-5" data-reveal>
            <div className="eyebrow">Covers</div>
            <ul className="mt-2 divide-y divide-[#f0f0f0]">{lessons.map((s) => <li key={s.num} className="flex items-center gap-3 py-2"><span className="mono text-[18px] font-black text-[#ccc]">{two(s.num)}</span><div className="min-w-0 flex-1"><div className="truncate text-[14px] font-extrabold">{s.title}</div></div><Link href={`/session/${s.num}/homework`} className="tick hover:text-brand">homework</Link></li>)}</ul>
          </div>
        </div>
      </Reveal><Footer /></div>);
  }
  return (<div className="flex min-h-screen flex-col"><Nav user={user} /><div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
    <Reveal className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 pb-8 pt-10">
      {head}
      <AssessForm kind="exam" id={ex.id} minutes={ex.minutes} questions={publicQuestions(ex.q)} backHref="/dashboard" backLabel="الجلسات" nextHref={ex.after < 14 ? `/session/${ex.after + 1}` : "/dashboard"} nextLabel={ex.after < 14 ? "الفصل التالي" : "الجلسات"} />
    </Reveal><Footer /></div>);
}
