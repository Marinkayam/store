"use client";

import { useEffect, useState } from "react";
import OopsStall from "./oops-stall";

/**
 * המסך לא נטען. אומר קודם את מה שילד/ה מפחד/ת ממנו: הדוכן שמור.
 * כשהחיבור חוזר, או כשחוזרים לאפליקציה, מנסים שוב לבד.
 */
export default function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const [offline, setOffline] = useState(false);
  const [fixing, setFixing] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const off = () => setOffline(true);
    const back = () => {
      setOffline(false);
      onRetry();
    };
    const seen = () => document.visibilityState === "visible" && navigator.onLine && onRetry();
    window.addEventListener("offline", off);
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [onRetry]);

  return (
    <div role="alert" data-testid="load-failed" className="min-h-[88dvh] flex flex-col items-center justify-center text-center gap-3 px-gutter py-8">
      <OopsStall fixing={fixing} />
      <h1 className="text-[20px] font-black leading-tight">{offline ? "אין אינטרנט כרגע" : "הדוכן לא נטען"}</h1>
      <p className="text-[14.5px] leading-relaxed max-w-[270px]">
        הדוכן שלכם שמור, שום דבר לא נמחק.
        {offline && " כשהאינטרנט יחזור, הוא ייטען לבד."}
      </p>
      <button
        type="button"
        data-testid="load-retry"
        disabled={fixing}
        onClick={() => {
          setFixing(true);
          setTimeout(onRetry, 700);
        }}
        className="fx-press bg-[var(--ink)] text-white px-8 min-h-12 text-[15px] font-bold mt-1"
      >
        {fixing ? "רגע…" : "לנסות שוב"}
      </button>
    </div>
  );
}
