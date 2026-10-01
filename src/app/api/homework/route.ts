import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handler } from "@/lib/api";
import { getHomework, grade } from "@/lib/assess";
const Body = z.object({ sessionNum: z.number().int().min(1).max(14), answers: z.record(z.string(), z.any()), self: z.record(z.string(), z.number()).default({}), durationSec: z.number().int().min(0).default(0) });
export const POST = handler(async (req: Request) => {
  const u = await requireUser();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "bad body" }, { status: 400 });
  const qs = getHomework(p.data.sessionNum); if (!qs) return NextResponse.json({ error: "no homework" }, { status: 404 });
  const r = grade(qs, p.data.answers, p.data.self);
  const row = await prisma.homeworkAttempt.create({ data: { userId: u.id, sessionNum: p.data.sessionNum, answers: JSON.stringify({ a: p.data.answers, s: p.data.self }), score: r.score, total: r.total, selfScore: r.selfScore, selfMax: r.selfMax, durationSec: p.data.durationSec } });
  return NextResponse.json({ ok: true, id: row.id, ...r });
});
