"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import CloseX from "@/app/close-x";
import UpdateCard from "./update-card";
import { MAX_CARDS, UPDATES, unseenUpdates, type Update } from "@/lib/updates";

/**
 * חלון "חדש בדוכן": כרטיס לכל שינוי, אפשר לדלג, וכל שינוי מופיע פעם אחת.
 *
 * מה שכבר ראו נשמר בחשבון (user_metadata) וגם במכשיר. באייפון, האפליקציה
 * במסך הבית, ספארי והדפדפן של וואטסאפ הם שלושה מקומות נפרדים, ובלי החשבון
 * אותו חלון היה קופץ בכל אחד מהם.
 *
 * רק במסך ההזמנות, ורק אחרי שאין חלון אחר פתוח (חגיגה, חג).
 * לתצוגה מקדימה: /dashboard?news=1
 */
const KEY = "duchan-updates-seen";
const local = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};

export default function UpdatesPopup({ createdAt }: { createdAt: string }) {
  const path = usePathname();
  const [cards, setCards] = useState<Update[]>([]);
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (path !== "/dashboard") return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      let list = UPDATES;
      if (new URLSearchParams(window.location.search).get("news") !== "1") {
        try { if (localStorage.getItem("duchan-updates-quiet")) return; } catch { return; }
        const { data } = await supabaseBrowser().auth.getUser();
        // לא יודעים מה כבר ראו? לא מציגים, כדי לא לחזור על עצמנו
        if (!data.user) return;
        const saved = data.user.user_metadata?.updates_seen;
        list = unseenUpdates(createdAt, [...local(), ...(Array.isArray(saved) ? saved : [])]);
      }
      if (!list.length) return;
      const open = () => {
        if (stop) return;
        if (document.querySelector("[aria-modal=true]")) { timer = setTimeout(open, 1500); return; }
        setI(0);
        setCards(list.slice(0, MAX_CARDS));
      };
      timer = setTimeout(open, 900);
    })();
    return () => { stop = true; clearTimeout(timer); };
  }, [path, createdAt]);

  useEffect(() => { if (cards.length) box.current?.focus({ preventScroll: true }); }, [cards, i]);

  /** נסגר בכל דרך = ראו. גם מה שלא נכנס לחלון מסומן, והוא מחכה ב"מה חדש בדוכן" */
  function done() {
    const ids = UPDATES.map((u) => u.id);
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* אין אחסון */ }
    setCards([]);
    return supabaseBrowser().auth.updateUser({ data: { updates_seen: ids } }).then(() => {}, () => {});
  }

  useEffect(() => {
    if (!cards.length) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && void done();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards]);

  const u = cards[i];
  if (!u) return null;
  const last = i === cards.length - 1;

  return (
    <div className="fixed inset-0 z-[94] bg-black/45 flex items-center justify-center px-gutter py-6" role="dialog" aria-modal="true" aria-labelledby="update-title" data-testid="updates-popup" data-card={u.id}>
      <div ref={box} tabIndex={-1} className="w-full max-w-[350px] max-h-full overflow-y-auto bg-white p-5 pt-3" style={{ outline: "none" }}>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[14px] font-bold shrink-0">חדש בדוכן</span>
          <span className="flex-1 flex gap-1" aria-hidden>
            {cards.length > 1 && cards.map((c, n) => <span key={c.id} className={`h-1 flex-1 ${n <= i ? "bg-[var(--ink)]" : "bg-[var(--sand)]"}`} />)}
          </span>
          <CloseX onClick={() => void done()} testid="updates-close" />
        </div>
        {/* גובה קבוע, כדי ש"הבא" לא יזוז מתחת לאצבע */}
        <div className="min-h-[338px]"><UpdateCard key={u.id} u={u} titleId="update-title" /></div>
        <button onClick={() => (last ? void done() : setI(i + 1))} className="btn btn-primary w-full mt-4" data-testid="updates-next">
          {last ? "הבנתי" : "הבא"}
        </button>
        <div className="flex justify-between mt-1.5 text-[13.5px]">
          <button
            onClick={() => { const to = u.href; void Promise.race([done(), new Promise((r) => setTimeout(r, 1200))]).then(() => window.location.assign(to)); }}
            className="underline min-h-11" data-testid="updates-go"
          >
            להראות לי איפה
          </button>
          {!last && <button onClick={() => void done()} className="underline text-[var(--muted)] min-h-11" data-testid="updates-skip">דילוג</button>}
        </div>
      </div>
    </div>
  );
}
