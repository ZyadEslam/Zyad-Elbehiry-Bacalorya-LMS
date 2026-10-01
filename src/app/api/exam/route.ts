import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handler } from "@/lib/api";
import { getExam, grade } from "@/lib/assess";
const Body = z.object({ examId: z.number().int().min(1).max(4), answers: z.record(z.string(), z.any()), self: z.record(z.string(), z.number()).default({}), durationSec: z.number().int().min(0).default(0) });
export const POST = handler(async (req: Request) => {
  const u = await requireUser();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "bad body" }, { status: 400 });
  const ex = getExam(p.data.examId); if (!ex) return NextResponse.json({ error: "no exam" }, { status: 404 });
  const prev = await prisma.examAttempt.findUnique({ where: { userId_examId: { userId: u.id, examId: ex.id } } });
  if (prev) return NextResponse.json({ error: "الامتحان تم تسليمه بالفعل — محاولة واحدة فقط" }, { status: 409 });
  const r = grade(ex.q, p.data.answers, p.data.self);
  await prisma.examAttempt.create({ data: { userId: u.id, examId: ex.id, answers: JSON.stringify({ a: p.data.answers, s: p.data.self }), score: r.score, total: r.total, selfScore: r.selfScore, selfMax: r.selfMax, durationSec: p.data.durationSec } });
  return NextResponse.json({ ok: true, ...r });
});
