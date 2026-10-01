"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function ResetExam({ userId, examId }: { userId: string; examId: number }) {
  const r = useRouter(); const [busy, setBusy] = useState(false);
  return <button disabled={busy} onClick={async () => { if (!confirm("فتح الامتحان لهذا الطالب؟ سيتم حذف محاولته الحالية.")) return; setBusy(true); await fetch("/api/admin/exam-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, examId }) }); setBusy(false); r.refresh(); }} className="tick mt-1 underline-offset-2 hover:text-brand hover:underline disabled:opacity-50">{busy ? "…" : "فتح الامتحان"}</button>;
}
