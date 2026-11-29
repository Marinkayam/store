"use client";

import { useEffect, useState } from "react";
import OrderAlerts from "./order-alerts";
import CloseX from "@/app/close-x";

/**
 * "לקבל התראה על כל הזמנה", במסך ההזמנות.
 *
 * מרינה, 11.2026: "האם יש פוש כשמגיעה הזמנה?" ... "כן תבנה". יש (0061),
 * אבל הכפתור הופיע רק בצעדים הראשונים, לפני ההזמנה הראשונה. בנתונים: מתוך
 * 20 דוכנים שקיבלו הזמנות בחודש, ל-8 לא היה אף מכשיר עם התראות, והם גילו
 * על הזמנות רק כשנכנסו לאתר.
 *
 * מופיע רק כשכבר יש הזמנות, ואין לבעלי הדוכן אף מכשיר רשום. "לא עכשיו"
 * מסתיר לשבועיים, בטלפון הזה.
 */
const KEY = (id: string) => `duchan-alerts-later-${id}`;

export default function AlertsNudge({ storeId }: { storeId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const t = Number(localStorage.getItem(KEY(storeId)) ?? 0);
      if (Date.now() - t < 14 * 864e5) return;
    } catch {}
    fetch(`/api/push?storeId=${encodeURIComponent(storeId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.available && (d.endpoints ?? []).length === 0) setShow(true);
      })
      .catch(() => {});
  }, [storeId]);
  if (!show) return null;
  const later = () => {
    try {
      localStorage.setItem(KEY(storeId), String(Date.now()));
    } catch {}
    setShow(false);
  };
  // קומפקטי: כותרת, איקס, וכפתור. ההוראות לאייפון כבר בתוך OrderAlerts.
  return (
    <section className="mx-gutter mt-4 bg-white border border-[var(--ink)] p-3.5 flex flex-col gap-2.5" data-testid="alerts-nudge" aria-labelledby="alerts-nudge-title">
      <div className="flex items-start justify-between gap-3">
        <h2 id="alerts-nudge-title" className="text-[14.5px] font-bold leading-snug">לקבל התראה על כל הזמנה</h2>
        <CloseX onClick={later} label="לא עכשיו" testid="alerts-nudge-later" />
      </div>
      <OrderAlerts storeId={storeId} cta="להפעיל התראות" />
    </section>
  );
}
