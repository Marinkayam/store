"use client";

import { useEffect, useState } from "react";

/**
 * מחכים שהתשלום יאושר: לואדר כיפי במקום רשימת שלבים יבשה.
 *
 * מרינה, 17.12.2026: "צריך לעשות loader כיפי כזה בזמן שמחכים שהתשלום
 * יתקבל". מטבעות נופלים לקופה, ומשפט מתחלף כל כמה שניות. המסך בודק לבד אם
 * אישרנו (activate-view), ומתחלף ל"הדוכן שלכם באוויר" בלי לרענן.
 * בלי תנועה למי שביקש פחות תנועה (prefers-reduced-motion, ב-globals.css).
 */

const LINES = [
  "סופרים את המטבעות…",
  "מצחצחים את הדלפק…",
  "תולים את השלט…",
  "מסדרים את המוצרים על המדף…",
  "החתול בודק שהכל מוכן…",
  "מנפחים בלונים לפתיחה…",
];

export default function PaymentWait() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % LINES.length), 2600);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col items-center" data-testid="payment-wait">
      <svg viewBox="0 0 120 110" width="160" height="147" aria-hidden className="pw-jar">
        {/* שלושה מטבעות שנופלים לקופה, בזה אחר זה */}
        {[0, 1, 2].map((n) => (
          <g key={n} className="pw-coin" style={{ animationDelay: `${n * 0.8}s` }} transform={`translate(${44 + n * 12} 0)`}>
            <circle cx="0" cy="14" r="9" fill="#F2C94C" stroke="#3B3A36" strokeWidth="2" />
            <text x="0" y="18" textAnchor="middle" fontSize="10" fontWeight="700" fill="#3B3A36">₪</text>
          </g>
        ))}
        {/* הקופה */}
        <g className="pw-box">
          <rect x="22" y="52" width="76" height="48" rx="4" fill="#B39BD0" stroke="#3B3A36" strokeWidth="2.5" />
          <rect x="44" y="52" width="32" height="5" rx="2" fill="#3B3A36" />
          <rect x="22" y="70" width="76" height="8" fill="#F6F0E8" stroke="#3B3A36" strokeWidth="2" />
          <circle cx="47" cy="88" r="2.4" fill="#3B3A36" />
          <circle cx="73" cy="88" r="2.4" fill="#3B3A36" />
          <path d="M55 92 q5 4 10 0" stroke="#3B3A36" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      </svg>
      <p className="text-[15px] font-bold mt-2 min-h-[1.6em]" aria-live="polite" data-testid="payment-wait-line">
        {LINES[i]}
      </p>
      <div className="pw-bar mt-2 w-full max-w-[240px] h-2 bg-white border border-[var(--line)] overflow-hidden" aria-hidden>
        <span />
      </div>
    </div>
  );
}
