"use client";

import { useEffect, useState, type ReactNode } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Logo } from "@/app/start/art";

/**
 * ההאדר של האתר: לוגו, "יש לי כבר דוכן" ו"לפתוח דוכן". מי שמחוברים רואים "לדוכן שלי".
 *
 * מרינה, 28.12.2026: "ההאדר לא מרגיש כמו האדר" (לכן פס עם רקע וקו, שנשאר למעלה), "לא ברור
 * מה זה כניסה", "צריכים להיות כפתורים". אותו האדר בדף הבית ובשאר דפי האתר.
 */
const HB = "h-10 px-[9px] min-[375px]:px-2.5 items-center justify-center whitespace-nowrap text-[14px] min-[375px]:text-[14.5px] font-bold leading-none border-[1.5px] border-[#4A3B2F] active:translate-y-px";

export default function SiteHeader({ tools, fixed = false, onLogo, onOpen, loginFirst = true }: {
  /** כפתורים נוספים לפני הכניסה (הצליל בדף הבית) */
  tools?: ReactNode;
  /** מעל התוכן, בלי לתפוס מקום (דף הבית) */
  fixed?: boolean;
  onLogo?: () => void;
  onOpen?: () => void;
  /** בטלפון צר אין מקום לכולם: true = הכניסה נשארת, false = tools נשארים */
  loginFirst?: boolean;
}) {
  /** undefined = עוד לא יודעים, ולא מציגים "יש לי כבר דוכן" לשנייה למי שכבר מחוברים */
  const [mine, setMine] = useState<string | null | undefined>();
  useEffect(() => {
    const supa = supabaseBrowser();
    supa.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setMine(null);
      const { data: s } = await supa.from("stores").select("display_name").order("created_at", { ascending: true }).limit(1).maybeSingle();
      setMine(s?.display_name ?? null);
    }).catch(() => setMine(null));
  }, []);
  const main = `${HB} inline-flex bg-[#CDB9DA]`;
  return (
    <header className={`${fixed ? "fixed inset-x-0" : "sticky w-full"} top-0 z-30 bg-[#FFFBF4] text-[#262626] border-b-[1.5px] border-[#4A3B2F]`} data-testid="start-bar">
      <div className="h-[64px] flex items-center gap-1.5 px-gutter w-full max-w-5xl mx-auto" data-testid="start-header">
        <a href="/" onClick={onLogo && ((e) => { e.preventDefault(); onLogo(); })} className="min-h-11 inline-flex items-center -ms-1" aria-label="דוכן, לדף הבית"><Logo /></a>
        <span className="flex-1" />
        {tools}
        {mine === null && <a href="/login" className={`${HB} bg-white ${loginFirst ? "inline-flex" : "hidden min-[375px]:inline-flex"}`} data-testid="home-login">יש לי כבר דוכן</a>}
        {mine ? <a href="/dashboard" className="h-10 px-4 inline-flex items-center text-[15px] font-bold leading-none bg-[#262626] text-white" title={mine} data-testid="my-store-card">לדוכן שלי</a>
          : onOpen ? <button type="button" onClick={onOpen} className={main} data-testid="home-start">לפתוח דוכן</button>
          : <a href="/onboarding" className={main} data-testid="home-start">לפתוח דוכן</a>}
      </div>
    </header>
  );
}
