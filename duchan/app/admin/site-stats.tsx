"use client";

import { useEffect, useState } from "react";

/** "מאיפה מגיעים לאתר" בחמ"ל (0083): דף הבית והמדריכים, לא הדוכנים. רק כמה, אף פעם לא מי. */
type Data = { visits: number; builds: number; sources: { source: string; label: string; visits: number; builds: number }[]; pages: { page: string; label: string; visits: number; google: number }[] };
const RANGES = [[1, "היום"], [7, "7 ימים"], [30, "30 ימים"]] as const;

const visits = (n: number) => (n === 1 ? "כניסה אחת" : `${n} כניסות`);

export default function SiteStats() {
  const [days, setDays] = useState<number>(7);
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    let on = true;
    fetch(`/api/admin/site-stats?days=${days}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((x) => on && setD(x));
    return () => { on = false; };
  }, [days]);
  return (
    <section className="bg-white border border-[var(--line)] p-3.5" data-testid="admin-site-stats">
      <h2 className="text-[14px] font-bold">מאיפה מגיעים לאתר</h2>
      <div className="flex gap-1.5 mt-2.5">
        {RANGES.map(([n, l]) => (
          <button key={n} onClick={() => setDays(n)} aria-pressed={days === n} className={`px-2.5 py-1 text-[12px] border ${days === n ? "bg-[var(--ink)] text-white border-[var(--ink)]" : "border-[var(--line)]"}`}>{l}</button>
        ))}
      </div>
      {d && !d.visits && !d.builds && <p className="text-[13px] text-[var(--muted)] mt-3">עוד אין כניסות בתקופה הזו.</p>}
      {d && (!!d.visits || !!d.builds) && (
        <>
          <p className="text-[13.5px] mt-3" data-testid="site-total">{visits(d.visits)} · התחילו לבנות דוכן: {d.builds}</p>
          <ul className="mt-2 text-[13px]" data-testid="site-sources">
            {d.sources.map((s) => (
              <li key={s.source} className="flex justify-between py-1.5 border-t border-[var(--sand)]"><span>{s.label}</span><span className="tabular-nums text-[var(--muted)]">{visits(s.visits)}{s.builds ? ` · בנו: ${s.builds}` : ""}</span></li>
            ))}
          </ul>
          <h3 className="text-[13px] font-bold mt-3">לאיזה דף</h3>
          <ul className="mt-1 text-[13px]" data-testid="site-pages">
            {d.pages.map((p) => (
              <li key={p.page} className="flex justify-between gap-3 py-1.5 border-t border-[var(--sand)]"><span className="truncate">{p.label}</span><span className="tabular-nums text-[var(--muted)] shrink-0">{p.visits}{p.google ? ` · ${p.google} מגוגל` : ""}</span></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
