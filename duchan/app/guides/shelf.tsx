"use client";

import { useState, type ReactNode } from "react";

/** הסרטונים, עם סינון לפי נושא. הכול מגיע מהשרת, והסינון רק מסתיר, כדי שגוגל יראה את כולם. */
export default function Shelf({ groups, items }: { groups: { key: string; label: string }[]; items: { slug: string; group: string; card: ReactNode }[] }) {
  const [on, setOn] = useState("");
  return (
    <>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="סינון לפי נושא">
        {[{ key: "", label: "הכול" }, ...groups].map((g) => (
          <button key={g.key} type="button" className="chip" aria-pressed={on === g.key} onClick={() => setOn(g.key)} data-testid={`guides-chip-${g.key || "all"}`}>{g.label}</button>
        ))}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7 mt-6" data-testid="guide-videos">
        {items.map((x) => <li key={x.slug} hidden={!!on && x.group !== on}>{x.card}</li>)}
      </ul>
    </>
  );
}
