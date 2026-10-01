import hwRaw from "@/data/homework.json";
import exRaw from "@/data/exams.json";

export type Q =
  | { type: "tf"; q: string; ans: boolean; why?: string }
  | { type: "mcq"; q: string; opts: string[]; ans: number; why?: string }
  | { type: "fill"; text: string; bank: string[]; answers: string[] }
  | { type: "term"; q: string; accept: string[]; why?: string }
  | { type: "essay"; q: string; model: string; marks: number };
export type Exam = { id: number; title: string; after: number; lessons: number[]; minutes: number; q: Q[] };

export const HOMEWORK = hwRaw as unknown as Record<string, Q[]>;
export const EXAMS = exRaw as unknown as Exam[];
export const getHomework = (sessionNum: number) => HOMEWORK[String(sessionNum)];
export const getExam = (id: number) => EXAMS.find((e) => e.id === id);
export const examAfter = (sessionNum: number) => EXAMS.find((e) => e.after === sessionNum);

/** Strip answer key / explanations before sending questions to the browser */
export function publicQuestions(qs: Q[]) {
  return qs.map((q) => {
    switch (q.type) {
      case "tf": return { type: q.type, q: q.q };
      case "mcq": return { type: q.type, q: q.q, opts: q.opts };
      case "fill": return { type: q.type, text: q.text, bank: q.bank, n: q.answers.length };
      case "term": return { type: q.type, q: q.q };
      case "essay": return { type: q.type, q: q.q, marks: q.marks, model: q.model };
    }
  });
}
export type PublicQ = ReturnType<typeof publicQuestions>[number];

/** Arabic/English answer normalisation for typed terms */
export function norm(s: string) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")       // tashkeel + tatweel
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s/]/gu, " ")
    .replace(/\s+/g, " ").trim();
}
const stripAl = (s: string) => s.split(" ").map((w) => w.replace(/^(ال|the )/, "")).join(" ").trim();

export type Answers = Record<string, any>;               // qIndex -> answer
export type Detail = { ok: boolean | null; got: any; exp: any; pts: number; max: number; why?: string };

/** Auto-grade everything except essays (which are self-checked). */
export function grade(qs: Q[], answers: Answers, self: Record<string, number> = {}) {
  let score = 0, total = 0, selfScore = 0, selfMax = 0;
  const details: Detail[] = qs.map((q, i) => {
    const a = answers[String(i)];
    switch (q.type) {
      case "tf": { total++; const ok = typeof a === "boolean" && a === q.ans; if (ok) score++; return { ok, got: a, exp: q.ans, pts: ok ? 1 : 0, max: 1, why: q.why }; }
      case "mcq": { total++; const ok = Number(a) === q.ans; if (ok) score++; return { ok, got: a, exp: q.ans, pts: ok ? 1 : 0, max: 1, why: q.why }; }
      case "fill": {
        const arr: string[] = Array.isArray(a) ? a : []; let p = 0;
        q.answers.forEach((x, k) => { if (norm(arr[k] ?? "") === norm(x)) p++; });
        total += q.answers.length; score += p;
        return { ok: p === q.answers.length ? true : p > 0 ? null : false, got: arr, exp: q.answers, pts: p, max: q.answers.length };
      }
      case "term": {
        total++; const g = norm(String(a ?? "")); const ok = !!g && q.accept.some((x) => { const n = norm(x); return n === g || stripAl(n) === stripAl(g); });
        if (ok) score++; return { ok, got: a, exp: q.accept[0], pts: ok ? 1 : 0, max: 1, why: q.why };
      }
      case "essay": {
        const m = q.marks || 5; const s = Math.max(0, Math.min(m, Number(self[String(i)] ?? 0)));
        selfMax += m; selfScore += s;
        return { ok: null, got: a, exp: q.model, pts: s, max: m };
      }
    }
  });
  return { score, total, selfScore, selfMax, pct: total ? Math.round((score / total) * 100) : 0, details };
}
