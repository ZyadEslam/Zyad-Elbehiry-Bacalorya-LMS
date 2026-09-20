"use client";
import { useEffect } from "react";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="deckbg grid min-h-screen place-items-center p-6">
      <div className="panel max-w-md p-8 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand font-mono text-2xl font-black text-white">{"</>"}</div>
        <h1 className="text-2xl font-black">حصل خطأ مؤقت في الاتصال</h1>
        <p className="mt-2 font-semibold text-[#5f6368]">غالبًا مشكلة لحظية في قاعدة البيانات. جرّب تاني بعد ثانية.</p>
        {error.digest && <p className="mt-2 font-mono text-xs text-[#999]" dir="ltr">digest: {error.digest}</p>}
        <div className="mt-5 flex justify-center gap-2"><button onClick={reset} className="btn-primary">🔄 إعادة المحاولة</button><a href="/login" className="btn-ghost">تسجيل الدخول</a></div>
      </div>
    </main>
  );
}
