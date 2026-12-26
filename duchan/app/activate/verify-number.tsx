"use client";

import PhoneVerify from "../phone-verify";

/**
 * המספר שאליו יכתבו הקונים. נרשמים בלי מספר, ומוסיפים אותו פעם אחת, עם
 * ההורים, לפני שהדוכן נפתח. הקוד בהודעה מוודא שהוא באמת שלהם.
 * phone: מספר שכבר נכתב ועוד לא אומת (מי שנרשמו ב-26.12.2026).
 */
export default function VerifyNumber({ storeId, token, phone, bare = false, onDone }: { storeId: string; token?: string; phone?: string | null; /** הכותרת כבר כתובה מעליו */ bare?: boolean; onDone: (phone: string) => void }) {
  return (
    <div data-testid="add-number">
      <PhoneVerify
        title={bare ? "" : "לאיזה מספר יכתבו הקונים?"} subtitle="של אחד ההורים, או שלכם. שולחים אליו קוד." cta="לשלוח קוד"
        initialPhone={phone ?? undefined} fixed={!!phone} attach={phone ? undefined : { storeId, token }} onVerified={(r) => onDone(r.phone)}
      />
    </div>
  );
}
