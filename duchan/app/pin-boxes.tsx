"use client";

import { useEffect, useRef, useState } from "react";

/**
 * ארבע קופסאות לקוד הסודי. שדה אחד שקוף מעל הקופסאות, כמו בקוד של הסמס.
 * hide — בכניסה מראים נקודות, כדי שמי שעומד ליד לא יראה.
 */
export default function PinBoxes({ value, onChange, err = false, hide = false, label }: {
  value: string; onChange: (v: string) => void; err?: boolean; hide?: boolean; label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div className={`relative ${err ? "code-shake" : ""}`} dir="ltr" data-testid="pin-boxes">
      <div className="flex justify-center gap-2.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => {
          const d = value[i];
          const active = focus && i === Math.min(value.length, 3) && value.length < 4;
          return (
            <span
              key={i}
              className={`w-[58px] h-[66px] grid place-items-center text-[30px] font-bold tabular-nums bg-white border-[1.5px] transition-colors ${
                err ? "border-[var(--danger)] text-[var(--danger)]" : active || d ? "border-[var(--ink)]" : "border-[var(--line)]"
              }`}
            >
              {d ? (hide ? <span className="w-3 h-3 rounded-full bg-current" /> : d) : active ? <span className="code-caret" /> : ""}
            </span>
          );
        })}
      </div>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        type="tel"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        aria-label={label}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        className="code-ghost absolute inset-0 w-full h-full text-center text-[16px]"
      />
    </div>
  );
}
