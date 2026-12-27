"use client";

import { useEffect, useState } from "react";
import Icon from "@/app/icons";
import ClosedStall from "./closed-stall";

/**
 * מחכים שהתשלום יגיע. לואדר אחד, בכל מסך שרואים אחרי "שילמנו".
 *
 * מרינה, 17.12.2026: "צריך לעשות loader כיפי כזה בזמן שמחכים שהתשלום יתקבל".
 * מרינה, 27.12.2026: "שיבינו שזה שהם סימנו לא אומר שהחנות נפתחה".
 *
 * לכן: הדוכן מצויר סגור, ומתחתיו שלוש תחנות. "סימנתם" כבר מסומנת, מטבע נוסע
 * שוב ושוב רק עד "בודקים שהכסף הגיע", והתחנה של הדוכן נשארת עם מנעול. המשפטים
 * המתחלפים מדברים על המתנה, ולא על הכנות לפתיחה ("תולים את השלט" נקרא כאילו
 * הדוכן כבר נפתח).
 */

const LINES = [
  "מחכים למטבעות…",
  "החתול שומר על הדוכן בינתיים…",
  "בודקים אם הכסף הגיע…",
  "סופרים שוב, ליתר ביטחון…",
  "עוד סגור, אבל מתקרבים…",
];

/** שלוש התחנות. בלי הדוכן הגדול, למסכים שכבר יש בהם תוכן אחר */
export function PayTrack({ className = "", first = "סימנתם ששילמתם" }: { className?: string; first?: string }) {
  const dot = "relative z-[1] w-11 h-11 rounded-full grid place-items-center";
  const cap = "text-[12.5px] leading-snug mt-1.5";
  return (
    <ol className={`relative grid grid-cols-3 text-center text-[var(--ink)] ${className}`} data-testid="pay-track">
      {/* הקו: מלא עד הבדיקה, מקווקו עד הדוכן */}
      <span aria-hidden className="absolute top-[21px] right-[16.66%] w-1/3 h-[3px] bg-[var(--olive)]" />
      <span aria-hidden className="absolute top-[21px] left-[16.66%] w-1/3 border-t-[3px] border-dotted border-[var(--line)]" />
      <span aria-hidden className="pw-travel absolute z-[2] top-[9px] right-[16.66%] w-1/3">
        <span className="block w-[26px] h-[26px] -mr-[13px] rounded-full bg-[#F2C94C] border-2 border-[#3B3A36] text-[13px] font-bold leading-[22px] text-center">₪</span>
      </span>
      <li className="flex flex-col items-center px-1">
        <span className={`${dot} bg-[var(--olive)]`}><Icon name="check" size={20} tone="#fff" className="text-white" /></span>
        <span className={cap}>{first}</span>
      </li>
      <li className="flex flex-col items-center px-1" aria-current="step">
        <span className={`${dot} bg-white border-[2.5px] border-[var(--ink)]`}>
          <span className="pw-ring absolute -inset-[7px] rounded-full border-[3px] border-transparent border-t-[var(--lavender-deep)]" aria-hidden />
          <Icon name="coins" size={22} />
        </span>
        <span className={`${cap} font-bold`}>בודקים שהכסף הגיע</span>
      </li>
      <li className="flex flex-col items-center px-1">
        <span className={`${dot} bg-[var(--sand)]`}><Icon name="lock" size={20} tone="none" /></span>
        <span className={`${cap} text-[var(--muted)]`}>רק אז הדוכן נפתח</span>
      </li>
    </ol>
  );
}

export default function PaymentWait({ name, first }: { name: string; first?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % LINES.length), 2600);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col items-center" data-testid="payment-wait">
      <ClosedStall name={name} className="w-full max-w-[250px]" />
      <PayTrack first={first} className="w-full mt-5" />
      {/* aria-hidden: משפט קישוט שמתחלף כל כמה שניות לא צריך להיקרא בקול שוב ושוב */}
      <p className="text-[14px] text-[var(--muted)] mt-4 min-h-[1.6em]" aria-hidden data-testid="payment-wait-line">{LINES[i]}</p>
    </div>
  );
}
