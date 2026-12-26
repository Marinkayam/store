"use client";

import { useState } from "react";

/** "שימצאו אותנו בחיפוש" (0084). כבוי עד שמדליקים, ומדליקים רק כשההורים יודעים. */
export default function SearchableRow({ storeId, initial, onToast }: { storeId: string; initial: boolean; onToast: (m: string) => void }) {
  const [on, setOn] = useState(initial);
  const [asking, setAsking] = useState(false);
  const [parents, setParents] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async (next: boolean) => {
    setBusy(true);
    const r = await fetch("/api/stores/searchable", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ storeId, on: next, parents }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return onToast(((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? "לא נשמר. אפשר לנסות שוב");
    setOn(next); setAsking(false); setParents(false);
    onToast(next ? "עכשיו אפשר למצוא אתכם בחיפוש" : "הדוכן לא מופיע בחיפוש");
  };
  return (
    <section className="border-t border-[var(--line)] pt-4" data-testid="searchable">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[14.5px] font-bold">שימצאו אותנו בחיפוש</h3>
        <button role="switch" aria-checked={on} aria-label="שימצאו אותנו בחיפוש" disabled={busy} onClick={() => (on ? save(false) : setAsking(!asking))} data-testid="searchable-switch" className={`w-12 h-7 rounded-full p-1 shrink-0 transition-colors ${on ? "bg-[var(--ink)]" : "bg-[var(--stone)]"}`}>
          <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? "-translate-x-5" : ""}`} />
        </button>
      </div>
      <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-1">
        {on ? "מי שכותבים את שם הדוכן ב-duchan.app/find רואים אתכם." : "חברים כותבים את שם הדוכן ומוצאים אתכם, גם בלי לינק."}
      </p>
      {asking && !on && (
        <div className="mt-3 flex flex-col gap-3" data-testid="searchable-ask">
          <p className="text-[13px] leading-relaxed">רואים רק את שם הדוכן, האייקון והמוצרים. לא רואים עיר או טלפון. כדאי ששם המשפחה שלכם לא יהיה בשם הדוכן.</p>
          <label className="flex items-center gap-2.5 text-[14px]">
            <input type="checkbox" checked={parents} onChange={(e) => setParents(e.target.checked)} className="w-5 h-5" data-testid="searchable-parents" />
            ההורים שלי יודעים ומסכימים
          </label>
          <button disabled={!parents || busy} onClick={() => save(true)} className="btn btn-primary w-full disabled:opacity-40" data-testid="searchable-on">להופיע בחיפוש</button>
        </div>
      )}
    </section>
  );
}
