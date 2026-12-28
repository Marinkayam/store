"use client";

import { useState } from "react";
import Icon from "@/app/icons";

/** שדה אחד וכפתור. אותו טופס בדף הבית ובדף החיפוש. bar = שורת חיפוש דקה, בראש דף הבית. */
export default function FindForm({ initial = "", compact = false, bar = false }: { initial?: string; compact?: boolean; bar?: boolean }) {
  const [q, setQ] = useState(initial);
  if (bar)
    return (
      <form action="/find" method="get" className="w-full max-w-[310px] h-11 flex items-center bg-white/75 border border-[#4A3B2F]/45 focus-within:bg-white focus-within:border-[#4A3B2F]" data-testid="find-form" role="search">
        <input name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="מחפשים דוכן? שם או מילת קוד" aria-label="מחפשים דוכן? שם הדוכן או מילת הקוד" autoComplete="off" enterKeyHint="go" className="find-bar flex-1 min-w-0 h-full px-3 text-[16px] text-[#262626]" data-testid="find-input" />
        <button type="submit" className="w-11 h-full grid place-items-center text-[#262626]" aria-label="חיפוש" data-testid="find-go"><Icon name="search" size={21} /></button>
      </form>
    );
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
