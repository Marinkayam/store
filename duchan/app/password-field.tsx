"use client";

import { useState } from "react";

/**
 * שדה סיסמה עם "להראות", כמו בכל אתר. autoComplete גורם לטלפון להציע לשמור אותה.
 *
 * כשבוחרים סיסמה חדשה היא גלויה מההתחלה: ילדים רואים מה כתבו, והאייפון לא
 * מחליף אותה בסיסמה אקראית שהם לא מכירים. הטופס מסתיר אותה ברגע השליחה
 * (sending), כי רק אז הדפדפן מזהה סיסמה ומציע לשמור.
 */
export default function PasswordField({ value, onChange, isNew = false, sending = false }: { value: string; onChange: (v: string) => void; isNew?: boolean; sending?: boolean }) {
  const [show, setShow] = useState(isNew);
  return (
    <div>
      <label htmlFor="password" className="t-small font-medium">סיסמה</label>
      <div className="relative mt-1.5">
        <input id="password" name="password" value={value} onChange={(e) => onChange(e.target.value)} type={show && !sending ? "text" : "password"} autoComplete={isNew ? "new-password" : "current-password"}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={100} placeholder={isNew ? "לפחות 6 אותיות" : ""} aria-label="סיסמה" className="field w-full ps-4 pe-20 py-4 text-[18px]" />
        <button type="button" onClick={() => setShow(!show)} className="absolute end-0 inset-y-0 px-4 text-[14px] underline text-[var(--muted)]" aria-pressed={show}>{show ? "להסתיר" : "להראות"}</button>
      </div>
    </div>
  );
}
