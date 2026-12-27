"use client";

import { useRef } from "react";
import { typedPrice, parsePrice } from "@/lib/money";
import type { DraftProduct } from "./page";

/**
 * המוצר הראשון (מרינה, 12.2026: "להוסיף את המוצר הראשון זה לא ממש יפה").
 *
 * במקום טופס: הכרטיס של המוצר, כמו שהקונים יראו אותו. מצלמים לתוך הכרטיס,
 * כותבים את השם במקום שבו הוא יופיע, ובוחרים מחיר בלחיצה. מחיר אחר? מקלידים.
 */
const PRICES = ["5", "10", "15", "20"];

export default function ProductStep({ p, set, pick, photoErr, busy, onNext, onSkip, nth = 1 }: {
  p: DraftProduct; set: (patch: Partial<DraftProduct>) => void; pick: (f: File) => void; photoErr: string; busy: boolean; onNext: () => void; onSkip: () => void;
  /** איזה מוצר זה: 1, 2 או 3 */ nth?: number;
}) {
  const file = useRef<HTMLInputElement>(null);
  // 0 מותר: מוצר בחינם (מרינה, 11.2026). רק שדה ריק חוסם.
  const ready = !!p.name.trim() && parsePrice(p.price) !== null;
  return (
    <div className="w-full flex flex-col gap-4">
      <div className="text-center">
        <h1 className="t-title">{nth === 1 ? "המוצר הראשון" : nth === 2 ? "המוצר השני" : "המוצר השלישי"}</h1>
        <p className="t-sub mt-1">ככה זה ייראה בדוכן שלכם.</p>
      </div>

      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />

      <div className="bg-white w-full max-w-[320px] mx-auto" data-testid="ob-card">
        <button type="button" onClick={() => file.current?.click()} data-testid="ob-photo" aria-label={p.imageData ? "להחליף תמונה" : "להוסיף תמונה"}
          className="relative block w-full aspect-square overflow-hidden bg-[#EFE8F5]">
          {p.imageData ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.imageData} alt="התמונה של המוצר" className="w-full h-full object-cover" />
              <span className="absolute bottom-3 right-3 bg-white px-3 py-1.5 text-[13px] font-bold">להחליף</span>
            </>
          ) : (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <PhotoArt />
              <span className="bg-[var(--ink)] text-white px-5 py-2.5 text-[15px] font-bold">להוסיף תמונה</span>
            </span>
          )}
        </button>
        <div className="px-4 pt-3 pb-4">
          <input value={p.name} maxLength={40} aria-label="שם המוצר" placeholder="איך קוראים לזה?" onChange={(e) => set({ name: e.target.value })}
            className="ob-line w-full py-2 text-[19px] font-bold" enterKeyHint="next" />
          <div className="flex items-center gap-2 mt-3" role="group" aria-label="מחיר">
            <span className="relative w-[84px] shrink-0">
              <input value={p.price} inputMode="decimal" aria-label="מחיר המוצר" placeholder="מחיר" onChange={(e) => set({ price: typedPrice(e.target.value, 4) })}
                className="ob-line w-full py-1.5 ps-5 text-[19px] font-bold tabular-nums" />
              <span className="absolute start-0 top-1/2 -translate-y-1/2 text-[17px] font-bold" aria-hidden>₪</span>
            </span>
            <span className="flex-1 grid grid-cols-5 gap-1">
              {[...PRICES, "0"].map((v) => (
                <button key={v} type="button" onClick={() => set({ price: p.price === v ? "" : v })} aria-pressed={p.price === v} aria-label={v === "0" ? "בחינם" : `${v} שקלים`} data-testid={v === "0" ? "ob-price-free" : `ob-price-${v}`}
                  className={`h-11 text-[14px] font-bold ${p.price === v ? "bg-[var(--ink)] text-white" : "bg-[#F3EFE8]"}`}>
                  {v === "0" ? "חינם" : v}
                </button>
              ))}
            </span>
          </div>
        </div>
      </div>
      {/* כמה יש: בלי השאלה הזו המוצר נשמר כ"אחד", ומופיע "נשאר אחרון" בלי שיבינו למה */}
      <div className="w-full max-w-[320px] mx-auto flex items-center justify-between" data-testid="ob-stock">
        <span className="text-[16px] font-bold">כמה יש לכם?</span>
        <span className="flex items-center gap-1">
          <button type="button" aria-label="פחות" disabled={p.stock <= 1} onClick={() => set({ stock: p.stock - 1 })} className="w-11 h-11 bg-white text-[22px] font-bold disabled:opacity-30">−</button>
          <b className="w-11 text-center text-[19px] tabular-nums" aria-live="polite">{p.stock}</b>
          <button type="button" aria-label="עוד" onClick={() => set({ stock: Math.min(999, p.stock + 1) })} className="w-11 h-11 bg-white text-[22px] font-bold">+</button>
        </span>
      </div>
      {photoErr && <p role="alert" className="t-small text-[var(--danger)] text-center">{photoErr}</p>}

      <button disabled={!ready || busy} onClick={onNext} data-testid="ob-save-product" className="btn btn-primary">{busy ? "שומרים…" : "להוסיף לדוכן ←"}</button>
      <button onClick={onSkip} data-testid="ob-skip-product" className="btn btn-tertiary t-small -mt-2">{nth === 1 ? "אחר כך" : "חזרה למדף"}</button>
    </div>
  );
}

/** מצלמה קטנה עם סקוויש, צמיד ועוגייה סביבה */
function PhotoArt() {
  const K = "#3B3A36";
  return (
    <svg viewBox="0 0 200 130" width="210" height="136" aria-hidden>
      <g className="safety-bob">
        <path d="M34 52 c-13 -11 -15 -28 1 -29 c16 -1 17 17 1 29 z" fill="#E8505B" stroke={K} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M24 25 q5 -7 11 -1 q6 -6 11 1 q-5 5 -11 2 q-6 3 -11 -2 z" fill="#7DB35A" stroke={K} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="31" cy="35" r="1.5" fill="#FFE6A6" /><circle cx="39" cy="34" r="1.5" fill="#FFE6A6" /><circle cx="35" cy="43" r="1.5" fill="#FFE6A6" />
      </g>
      <g className="safety-bob" style={{ animationDelay: ".5s" }}>
        <circle cx="166" cy="36" r="18" fill="#E2B071" stroke={K} strokeWidth="2.2" />
        <circle cx="160" cy="31" r="2.7" fill="#5B3A22" /><circle cx="171" cy="33" r="2.7" fill="#5B3A22" /><circle cx="165" cy="43" r="2.7" fill="#5B3A22" /><circle cx="156" cy="41" r="2" fill="#5B3A22" />
      </g>
      <g>
        <path d="M80 47 l7 -11 h26 l7 11 z" fill="#B39BD0" stroke={K} strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="58" y="46" width="84" height="60" rx="11" fill="#FFFDF9" stroke={K} strokeWidth="2.6" />
        <circle cx="100" cy="76" r="20" fill="#C9B6DE" stroke={K} strokeWidth="2.6" /><circle cx="100" cy="76" r="11" fill="#FFFDF9" stroke={K} strokeWidth="2.2" />
        <circle cx="95" cy="71" r="3" fill="#C9B6DE" /><circle cx="130" cy="58" r="3.4" fill="#F2C94C" stroke={K} strokeWidth="1.6" />
      </g>
      <g className="safety-bob" style={{ animationDelay: ".9s" }}>
        {Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; return <circle key={i} cx={172 + 15 * Math.cos(a)} cy={100 + 11 * Math.sin(a)} r="4.1" fill={["#F2A7B8", "#8EC5C0", "#F2C94C", "#B39BD0"][i % 4]} stroke={K} strokeWidth="1.3" />; })}
      </g>
    </svg>
  );
}
