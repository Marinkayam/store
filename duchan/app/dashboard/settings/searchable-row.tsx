"use client";

import { useState } from "react";

/** "שימצאו אותנו בחיפוש" (0084, 0085). דלוק לכולם, ואפשר לכבות. מופיעים רק כשמישהו מחפש את השם. */
export default function SearchableRow({ storeId, initial, onToast }: { storeId: string; initial: boolean; onToast: (m: string) => void }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const next = !on;
    setBusy(true);
    const r = await fetch("/api/stores/searchable", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ storeId, on: next }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return onToast(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "לא נשמר. אפשר לנסות שוב");
    setOn(next);
    onToast(next ? "עכשיו אפשר למצוא אתכם בחיפוש" : "הדוכן לא מופיע בחיפוש");
  };
  return (
    <section className="border-t border-[var(--line)] pt-4" data-testid="searchable">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[14.5px] font-bold">שימצאו אותנו בחיפוש</h3>
        <button role="switch" aria-checked={on} aria-label="שימצאו אותנו בחיפוש" disabled={busy} onClick={save} data-testid="searchable-switch" className={`w-12 h-7 rounded-full p-1 shrink-0 transition-colors ${on ? "bg-[var(--ink)]" : "bg-[var(--stone)]"}`}>
          <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? "-translate-x-5" : ""}`} />
        </button>
      </div>
      <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-1">
        {on
          ? "מי שכותבים את שם הדוכן ב-duchan.app מוצאים אתכם. רואים רק שם, אייקון וכמה מוצרים יש."
          : "כבוי. מגיעים אליכם רק עם הלינק או מילת הקוד."}
      </p>
    </section>
  );
}
