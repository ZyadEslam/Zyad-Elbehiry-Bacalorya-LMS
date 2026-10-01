import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handler } from "@/lib/api";
const Body = z.object({ userId: z.string(), examId: z.number().int() });
export const POST = handler(async (req: Request) => {
  await requireAdmin();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "bad body" }, { status: 400 });
  await prisma.examAttempt.deleteMany({ where: p.data });
  return NextResponse.json({ ok: true });
});
