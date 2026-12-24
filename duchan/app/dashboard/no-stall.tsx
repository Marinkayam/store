"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * "עוד אין לכם דוכן". אם המספר שנכנסו איתו הוא הוואטסאפ של דוכן שרשום על
 * מספר אחר (בדרך כלל של ההורה), אומרים את זה ונותנים להיכנס שוב עם המספר
 * הנכון (app/api/other-stall).
 */
export default function NoStall() {
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/other-stall")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setHint(d?.hint ?? null))
      .catch(() => {});
  }, []);

  async function relogin() {
    await supabaseBrowser().auth.signOut().catch(() => {});
    window.location.href = "/login";
  }

  if (hint)
    return (
      <div className="px-gutter pt-10 pb-8 text-center flex flex-col items-center gap-2" data-testid="other-stall">
        <h1 className="text-[18px] font-bold">הדוכן שלכם רשום על מספר אחר</h1>
        <p className="text-[14px] text-[var(--muted)]">
          נכנסים עם המספר שמסתיים ב-<span dir="ltr" className="font-bold text-[var(--ink)]">{hint}</span>
        </p>
        <button onClick={relogin} className="btn btn-primary w-full max-w-xs mt-3" data-testid="other-stall-relogin">
          להיכנס עם המספר הזה
        </button>
        <a href="/onboarding" className="text-[13px] underline min-h-11 flex items-center">או לפתוח דוכן חדש</a>
      </div>
    );

  return (
    <div className="p-8 text-center text-sm text-[var(--muted)] leading-relaxed" data-testid="no-stall">
      עוד אין לכם דוכן.
      <br />
      <a href="/onboarding" className="underline text-[var(--ink)]">לפתוח דוכן ←</a>
    </div>
  );
}
