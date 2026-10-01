import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SESSIONS, two } from "@/lib/content";
import { EXAMS } from "@/lib/assess";
import Nav from "@/components/ui/Nav";
import Footer from "@/components/ui/Footer";
import Reveal from "@/components/ui/Reveal";
import ResetExam from "./ResetExam";
export const dynamic = "force-dynamic";

export default async function Results() {
  const user = await getSessionUser(); if (!user || user.role !== "ADMIN") redirect("/dashboard");
  const [students, hw, ex] = await Promise.all([
    prisma.user.findMany({ where: { role: "STUDENT" }, orderBy: { name: "asc" }, select: { id: true, name: true, username: true, active: true } }),
    prisma.homeworkAttempt.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.examAttempt.findMany(),
  ]);
  type Cell = { best: number; max: number; last: number; n: number };
  const hwBy: Record<string, Record<number, Cell>> = {};
  for (const a of hw) { const c = (hwBy[a.userId] ??= {}); const v = a.score + a.selfScore, m = a.total + a.selfMax; const cur = c[a.sessionNum]; c[a.sessionNum] = { best: Math.max(cur?.best ?? 0, v), max: m, last: v, n: (cur?.n ?? 0) + 1 }; }
  const exBy: Record<string, Record<number, typeof ex[number]>> = {};
  for (const a of ex) (exBy[a.userId] ??= {})[a.examId] = a;
  const pct = (v: number, m: number) => (m ? Math.round((v / m) * 100) : 0);
  const tone = (p: number) => (p >= 85 ? "text-emerald-700" : p >= 60 ? "text-[#8a5a00]" : "text-brand");
  const hwAvg = SESSIONS.map((s) => { const xs = students.map((u) => hwBy[u.id]?.[s.num]).filter(Boolean) as Cell[]; return xs.length ? Math.round(xs.reduce((a, c) => a + pct(c.best, c.max), 0) / xs.length) : null; });
  const exAvg = EXAMS.map((e) => { const xs = students.map((u) => exBy[u.id]?.[e.id]).filter(Boolean); return xs.length ? Math.round(xs.reduce((a, c) => a + pct(c!.score + c!.selfScore, c!.total + c!.selfMax), 0) / xs.length) : null; });

  return (<div className="flex min-h-screen flex-col">
    <Nav user={user} />
    <div className="paper paper-fade absolute inset-x-0 top-0 -z-10 h-[360px]" />
    <Reveal className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 pb-8 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4" data-reveal>
        <div><div className="eyebrow">Admin · grades</div><h1 className="mt-1 text-[36px] font-black leading-none">نتائج الواجبات والامتحانات</h1><p className="mt-2 text-[14px] font-bold text-[#666]">الواجب: أفضل درجة (عدد المحاولات) · الامتحان: درجة المحاولة الوحيدة — اضغط «فتح» لإعادة الامتحان لطالب.</p></div>
        <div className="flex gap-2"><Link href="/admin" className="btn-ghost">لوحة التحكم</Link><Link href="/admin/users" className="btn-ghost">المستخدمون</Link></div>
      </div>

      <section className="panel overflow-hidden" data-reveal>
        <div className="border-b border-[#111] px-5 py-3"><h2 className="text-[18px] font-black">امتحانات الفصول</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-[13.5px]">
          <thead><tr className="bg-[#fafafa] text-right"><th className="px-5 py-2.5 font-black">الطالب</th>{EXAMS.map((e, i) => <th key={e.id} className="px-3 py-2.5 text-center font-black"><div>امتحان {e.id}</div><div className="tick">avg {exAvg[i] ?? "—"}%</div></th>)}</tr></thead>
          <tbody className="divide-y divide-[#f0f0f0]">{students.map((u) => <tr key={u.id} className={u.active ? "" : "opacity-50"}>
            <td className="px-5 py-2.5"><Link href={`/admin/students/${u.id}`} className="font-extrabold hover:text-brand">{u.name}</Link><div className="tick">@{u.username}</div></td>
            {EXAMS.map((e) => { const a = exBy[u.id]?.[e.id]; if (!a) return <td key={e.id} className="px-3 py-2.5 text-center text-[#bbb]">—</td>; const v = a.score + a.selfScore, m = a.total + a.selfMax, p = pct(v, m); return <td key={e.id} className="px-3 py-2.5 text-center"><div className={`mono font-black ${tone(p)}`} dir="ltr">{v}/{m} · {p}%</div><div className="tick">auto {a.score}/{a.total} · self {a.selfScore}/{a.selfMax}</div><ResetExam userId={u.id} examId={e.id} /></td>; })}
          </tr>)}</tbody>
        </table></div>
      </section>

      <section className="panel overflow-hidden" data-reveal>
        <div className="border-b border-[#111] px-5 py-3"><h2 className="text-[18px] font-black">واجبات الجلسات</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-[12.5px]">
          <thead><tr className="bg-[#fafafa] text-right"><th className="sticky right-0 bg-[#fafafa] px-5 py-2.5 font-black">الطالب</th>{SESSIONS.map((s, i) => <th key={s.num} className="px-2 py-2.5 text-center font-black" title={s.title}><div className="mono">{two(s.num)}</div><div className="tick">{hwAvg[i] ?? "—"}%</div></th>)}</tr></thead>
          <tbody className="divide-y divide-[#f0f0f0]">{students.map((u) => <tr key={u.id} className={u.active ? "" : "opacity-50"}>
            <td className="sticky right-0 bg-white px-5 py-2"><Link href={`/admin/students/${u.id}`} className="whitespace-nowrap font-extrabold hover:text-brand">{u.name}</Link></td>
            {SESSIONS.map((s) => { const c = hwBy[u.id]?.[s.num]; if (!c) return <td key={s.num} className="px-2 py-2 text-center text-[#ccc]">—</td>; const p = pct(c.best, c.max); return <td key={s.num} className="px-2 py-2 text-center"><div className={`mono font-black ${tone(p)}`} dir="ltr">{p}%</div><div className="tick" dir="ltr">{c.best}/{c.max} ×{c.n}</div></td>; })}
          </tr>)}</tbody>
        </table></div>
      </section>
    </Reveal>
    <Footer />
  </div>);
}
