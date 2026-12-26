"use client";

import { useState } from "react";
import PhoneVerify from "../phone-verify";
import { displayPhone } from "@/lib/phone";

/**
 * מאמתים את המספר, פעם אחת, לפני שהדוכן נפתח (0086).
 *
 * מי שנרשמו עם קוד סודי לא קיבלו הודעה בדרך, אז כאן מוודאים שהמספר באמת
 * שלהם: אליו יכתבו הקונים. בלי זה אפשר היה לפתוח דוכן על מספר של מישהו אחר.
 */
export default function VerifyNumber({ phone, helpHref, onDone }: { phone: string; helpHref: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (open)
    return (
      <div className="mt-3" data-testid="verify-number-open">
        <PhoneVerify title="מאמתים את המספר" subtitle="נשלח אליו קוד ב-SMS." cta="לשלוח לי קוד" initialPhone={phone} fixed onVerified={onDone} />
      </div>
    );
  return (
    <div className="mt-2">
      <p className="text-[13.5px] text-[var(--muted)] leading-relaxed">
        הקונים יכתבו ל-<b className="text-[var(--ink)]" dir="ltr">{displayPhone(phone)}</b>. שולחים אליו קוד, כדי לוודא שהוא שלכם.
      </p>
      <button onClick={() => setOpen(true)} className="mt-3 w-full bg-[var(--ink)] text-white py-3.5 text-[15px] font-bold" data-testid="verify-number">
        לאמת את המספר
      </button>
      <a href={helpHref} className="block text-center text-[13px] text-[var(--muted)] underline py-2.5">זה לא המספר שלי</a>
    </div>
  );
}
