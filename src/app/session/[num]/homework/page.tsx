import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSession, CHAPTERS, two } from "@/lib/content";
import { getHomework, publicQuestions, examAfter } from "@/lib/assess";
import Nav from "@/components/ui/Nav";
import Footer from "@/components/ui/Footer";
import Reveal from "@/components/ui/Reveal";
import AssessForm from "@/components/assess/AssessForm";
export const dynamic = "force-dynamic";
const fmtD = (d: Date) => d.toLocaleDateString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function HomeworkPage({ params }: { params: Promise<{ num: string }> }) {
  const user = await getSessionUser(); if (!user) redirect("/login");
  const { num } = await params; const s = getSession(Number(num)); const qs = s && getHomework(s.num); if (!s || !qs) notFound();
  const attempts = await prisma.homeworkAttempt.findMany({ where: { userId: user.id, sessionNum: s.num }, orderBy: { createdAt: "desc" }, take: 10 });
  const best = attempts.reduce<typeof attempts[number] | null>((b, a) => (!b || a.score + a.selfScore > b.score + b.selfScore ? a : b), null);
  const ex = examAfter(s.num);
  const counts = qs.reduce<Record<string, number>>((m, q) => ((m[q.type] = (m[q.type] || 0) + 1), m), {});
  return (<div className="flex min-h-screen flex-col">
    <Nav user={user} />
    <div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
    <Reveal className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 pb-8 pt-10">
      <div className="grid gap-6 md:grid-cols-[1fr_260px] md:items-end" data-reveal>
        <div>
          <div className="eyebrow">Homework · Session {two(s.num)} · {CHAPTERS[String(s.chapter)].en}</div>
          <h1 className="mt-1 text-[34px] font-black leading-tight">واجب الجلسة {s.num}: <span className="text-brand">{s.title}</span></h1>
          <p className="mt-3 max-w-2xl text-[15px] font-bold leading-relaxed text-[#555]">{qs.length} سؤال على نمط امتحان الوزارة: {counts.tf || 0} صح/خطأ · {counts.mcq || 0} اختياري · {counts.fill || 0} أكمل · {counts.term || 0} مصطلح · {counts.essay || 0} مقالي. التصحيح فوري، وتقدر تعيد المحاولة وقت ما تحب — بنحتفظ بأفضل درجة وآخر درجة.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-[13px] font-extrabold"><Link href={`/session/${s.num}`} className="btn-ghost !py-2">ارجع للشرح</Link>{ex && <Link href={`/exam/${ex.id}`} className="btn-dark !py-2">امتحان الفصل {ex.id}</Link>}</div>
        </div>
        <div className="panel p-5">
          <div className="eyebrow">Your record</div>
          <div className="mt-2 flex items-end justify-between"><div><div className="tick">best</div><div className="text-[30px] font-black leading-none" dir="ltr">{best ? `${best.score + best.selfScore}/${best.total + best.selfMax}` : "—"}</div></div><div className="text-left"><div className="tick">attempts</div><div className="text-[30px] font-black leading-none" dir="ltr">{attempts.length}</div></div></div>
          {attempts.length > 0 && <ul className="mt-3 max-h-28 divide-y divide-[#f0f0f0] overflow-auto text-[12px] font-bold text-[#666]">{attempts.map((a) => <li key={a.id} className="flex justify-between py-1"><span>{fmtD(a.createdAt)}</span><span dir="ltr">{a.score + a.selfScore}/{a.total + a.selfMax}</span></li>)}</ul>}
        </div>
      </div>
      <AssessForm kind="homework" id={s.num} questions={publicQuestions(qs)} backHref={`/session/${s.num}`} backLabel="رجوع للجلسة" nextHref={ex ? `/exam/${ex.id}` : s.num < 14 ? `/session/${s.num + 1}` : "/dashboard"} nextLabel={ex ? `امتحان الفصل ${ex.id}` : s.num < 14 ? "الجلسة التالية" : "الجلسات"} />
    </Reveal>
    <Footer />
  </div>);
}
