"use client";

import { useCallback, useEffect, useState } from "react";
import { mediaUrl } from "@/lib/media";

/**
 * "מוכנים, ועוד סגורים": דוכנים שנבנו ונעצרו לפני הפתיחה, עם הודעה מוכנה.
 *
 * מרינה, 27.12.2026: "תבנה את ההודעה לדוכנים שנעצרו לפני הפתיחה". לוחצים
 * "לשלוח", וואטסאפ נפתח עם ההודעה, והשורה עוברת ל"נשלח". מי שכבר קיבלו לא
 * מופיעים שוב לפני שבוע, ולכל היותר פעמיים.
 */
type Row = {
  id: string; name: string; emoji: string; avatar_key: string | null; products: number; lastAt: string;
  sentAt: string | null; times: number; off: boolean; state: "new" | "again" | "sent" | "off"; href: string;
};
type Data = { rows: Row[]; noPhone: number; sent24h: number; sentAll: number; openedAfter: number };

const DAILY = 15;
const FIRST = 10;

function ago(iso: string): string {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return "היום";
  if (d === 1) return "אתמול";
  if (d < 14) return `לפני ${d} ימים`;
  if (d < 60) return `לפני ${Math.round(d / 7)} שבועות`;
  return `לפני ${Math.round(d / 30)} חודשים`;
}

export default function OpenNudges({ onOpen }: { onOpen: (id: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/open-nudges", { cache: "no-store" }).catch(() => null);
    if (!r?.ok) { setErr(true); return; }
    setErr(false);
    setData(await r.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  async function mark(id: string, action: "sent" | "off" | "on") {
    // keepalive: הלחיצה פותחת את וואטסאפ, והדף יכול לרדת לרקע באמצע השמירה
    const r = await fetch("/api/admin/open-nudges", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: id, action }) }).catch(() => null);
    if (!r?.ok) setErr(true);
    else load();
  }

  if (err && !data) return <p className="bg-white border border-[var(--line)] p-3 text-[13px]" data-testid="open-nudges-error">רשימת הדוכנים הסגורים לא נטענה. <button className="underline" onClick={load}>לנסות שוב</button></p>;
  if (!data || (!data.rows.length && !data.sentAll)) return null;

  const waiting = data.rows.filter((r) => r.state === "new" || r.state === "again");
  const strong = waiting.filter((r) => r.products >= 3);
  const list = all ? waiting : strong;
  const shown = more ? list : list.slice(0, FIRST);
  const done = data.rows.filter((r) => r.state === "sent" || r.state === "off");
  const first = shown[0];

  const tab = (on: boolean) => `px-3 min-h-10 text-[12.5px] border ${on ? "bg-[var(--ink)] text-white border-[var(--ink)]" : "border-[var(--line)]"}`;

  return (
    <section className="bg-white border border-[var(--line)] p-3" data-testid="open-nudges">
      <h2 className="text-[14px] font-bold">מוכנים, ועוד סגורים · {waiting.length}</h2>
      <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-0.5">
        בנו דוכן עם מוצרים ולא שילמו. לוחצים &quot;לשלוח&quot;, ונפתחת הודעה מוכנה עם הלינק להורים.
      </p>
      <p className={`text-[12.5px] mt-1.5 ${data.sent24h >= DAILY ? "text-[var(--warn-ink)] font-bold" : "text-[var(--muted)]"}`} data-testid="open-nudges-stats">
        {data.sent24h >= DAILY
          ? `ביממה האחרונה נשלחו ${data.sent24h}. כדאי להמשיך מחר, כדי שוואטסאפ לא יחסום את המספר.`
          : `ביממה האחרונה נשלחו ${data.sent24h}. עדיף עד ${DAILY} ביום.`}
        {data.sentAll > 0 && ` נפתחו אחרי הודעה: ${data.openedAfter} מתוך ${data.sentAll}.`}
      </p>
      {err && <p role="alert" className="text-[12.5px] text-[var(--danger)] mt-1">הסימון האחרון לא נשמר. אפשר לנסות שוב.</p>}

      <div className="flex gap-2 mt-3">
        <button onClick={() => { setAll(false); setMore(false); }} aria-pressed={!all} className={tab(!all)} data-testid="open-nudges-strong">3 מוצרים ומעלה · {strong.length}</button>
        <button onClick={() => { setAll(true); setMore(false); }} aria-pressed={all} className={tab(all)} data-testid="open-nudges-all">כולם · {waiting.length}</button>
      </div>

      {first && (
        <details className="mt-2" data-testid="open-nudges-preview">
          <summary className="min-h-10 flex items-center text-[12.5px] underline cursor-pointer">מה כתוב בהודעה?</summary>
          <p className="text-[13px] leading-relaxed whitespace-pre-line break-words bg-[var(--canvas)] p-3">{decodeURIComponent(first.href.split("?text=")[1] ?? "")}</p>
        </details>
      )}

      <ul className="mt-1">
        {shown.map((r) => {
          const img = mediaUrl(r.avatar_key);
          return (
            <li key={r.id} className="border-t border-[var(--line)] py-2.5" data-testid="open-nudge-row" data-state={r.state}>
              <div className="flex items-center gap-2.5">
                <button onClick={() => onOpen(r.id)} className="flex-1 min-w-0 flex items-center gap-2.5 text-right">
                  <span className="w-9 h-9 shrink-0 bg-[var(--canvas)] grid place-items-center overflow-hidden text-[18px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : r.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-bold truncate">{r.name}</span>
                    <span className="block text-[12px] text-[var(--muted)]">
                      {r.products === 1 ? "מוצר אחד" : `${r.products} מוצרים`} · {ago(r.lastAt)}
                      {r.state === "again" && r.sentAt ? ` · הודעה ${ago(r.sentAt)}` : ""}
                    </span>
                  </span>
                </button>
                <a
                  href={r.href} target="_blank" rel="noopener noreferrer" onClick={() => mark(r.id, "sent")}
                  className="shrink-0 bg-[var(--whatsapp)] text-white px-4 min-h-11 grid place-items-center text-[13px] font-bold" data-testid="open-nudge-send"
                >
                  {r.state === "again" ? "להזכיר" : "לשלוח"}
                </a>
                <button onClick={() => setPeek(peek === r.id ? null : r.id)} aria-expanded={peek === r.id} aria-label={`עוד אפשרויות ל${r.name}`} className="shrink-0 min-w-9 min-h-11 text-[18px] text-[var(--muted)]" data-testid="open-nudge-more">⋮</button>
              </div>
              {peek === r.id && (
                <button onClick={() => { setPeek(null); mark(r.id, "off"); }} className="min-h-10 text-[12.5px] underline text-[var(--muted)]" data-testid="open-nudge-off">לא לשלוח להם</button>
              )}
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="text-[13px] text-[var(--muted)] py-3">{waiting.length ? "אין כאלה עכשיו. אפשר לעבור על \"כולם\"." : "שלחנו לכולם."}</p>}
      {list.length > shown.length && (
        <button onClick={() => setMore(true)} className="w-full min-h-11 text-[13px] underline border-t border-[var(--line)]" data-testid="open-nudges-more">להראות עוד {list.length - shown.length}</button>
      )}

      {done.length > 0 && (
        <details className="border-t border-[var(--line)]" data-testid="open-nudges-done">
          <summary className="min-h-11 flex items-center text-[13px] cursor-pointer">כבר טופלו · {done.length}</summary>
          <ul>
            {done.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-1.5 text-[12.5px]">
                <button onClick={() => onOpen(r.id)} className="flex-1 min-w-0 truncate text-right">{r.name}</button>
                {r.state === "off" ? (
                  <button onClick={() => mark(r.id, "on")} className="underline text-[var(--muted)] min-h-9" data-testid="open-nudge-on">לא לשלוח · לבטל</button>
                ) : (
                  <span className="text-[var(--muted)]">נשלח {r.sentAt ? ago(r.sentAt) : ""}{r.times > 1 ? ` · ${r.times} פעמים` : ""}</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {data.noPhone > 0 && (
        <p className="text-[12px] text-[var(--muted)] border-t border-[var(--line)] pt-2 mt-1" data-testid="open-nudges-nophone">
          {data.noPhone === 1 ? "עוד דוכן אחד מוכן, בלי מספר טלפון" : `עוד ${data.noPhone} דוכנים מוכנים, בלי מספר טלפון`}. הם רואים את ההסבר כשהם נכנסים.
        </p>
      )}
    </section>
  );
}
