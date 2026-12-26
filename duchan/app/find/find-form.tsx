"use client";

import { useState } from "react";

/** שדה אחד וכפתור. אותו טופס בדף הבית ובדף החיפוש. */
export default function FindForm({ initial = "", compact = false }: { initial?: string; compact?: boolean }) {
  const [q, setQ] = useState(initial);
  return (
    <form action="/find" method="get" className="w-full max-w-sm flex gap-2" data-testid="find-form" role="search">
      <input
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="שם הדוכן או מילת קוד"
        aria-label="שם הדוכן או מילת הקוד"
        autoComplete="off"
        enterKeyHint="go"
        className={`flex-1 min-w-0 border-[1.5px] border-[var(--ink)] px-3 ${compact ? "h-11 text-[15px]" : "h-12 text-[16px]"}`}
        data-testid="find-input"
      />
      <button type="submit" className={`font-bold px-4 shrink-0 ${compact ? "h-11 text-[14px] bg-white border-[1.5px] border-[var(--ink)] text-[var(--ink)]" : "h-12 text-[15px] bg-[var(--ink)] text-white"}`} data-testid="find-go">
        חיפוש
      </button>
    </form>
  );
}
