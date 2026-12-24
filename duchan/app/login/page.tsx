"use client";

import HomeStall from "../home-stall";
import LegalLinks from "../legal-links";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import PhoneVerify from "../phone-verify";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PIN_LATER_KEY, safeNext } from "@/lib/pin-client";

// כניסה בסמס בלבד. אין סיסמה לזכור ואין מייל להקליד.
//
// מי שנרשמה בעבר במייל נכנסת כאן עם אותו מספר וואטסאפ שרשום בחנות שלה,
// והשרת מחבר את המספר לחשבון הקיים. אין מסך "העברה" ואין מה להסביר לה.

function Login() {
  const params = useSearchParams();

  /**
   * מחוברת? לא מבקשים מספר.
   *
   * הסשן חי בעוגייה ושורד סגירת דפדפן, אבל מסך הכניסה לא בדק אותו — אז מי
   * שהגיעה שוב ללינק ראתה שדה טלפון ריק והסיקה, בצדק, שהמערכת שכחה אותה.
   */
  useEffect(() => {
    supabaseBrowser()
      .auth.getUser()
      .then(({ data }) => {
        if (data.user) window.location.replace(safeNext(params.get("next")));
      })
      .catch(() => {});
  }, [params]);

  return (
    <PhoneVerify
      title="כניסה לדוכן"
      subtitle="מקלידים מספר, מקבלים קוד. זהו."
      cta="לשלוח לי קוד"
      allowPin
      onVerified={({ hasStore, invite, offerPin }) => {
        // ניווט מלא ולא router.replace: הסשן נוצר בשרת ונשלח כעוגייה בתשובה
        // של ה-fetch. ניווט צד-לקוח לא טוען מחדש את הקליינט של Supabase,
        // והדשבורד עולה ריק כי הוא עדיין חושב שאף אחת לא מחוברת.
        const raw = params.get("next");
        const next = raw ? safeNext(raw) : null;
        // הזמנה לדוכן משותף שמחכה למספר הזה (0057)
        const to = next ?? (hasStore ? "/dashboard" : invite ? `/join/${invite}` : "/onboarding");
        // פעם אחת אחרי כניסה בסמס מציעים קוד סודי, ובפעם הבאה נכנסים בלי הודעה
        let later = false;
        try { later = Number(localStorage.getItem(PIN_LATER_KEY) ?? 0) > Date.now(); } catch { /* אין אחסון */ }
        window.location.assign(offerPin && !later ? `/pin?offer=1&next=${encodeURIComponent(to)}` : to);
      }}
    />
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-gutter py-6">
      {/* אותו דוכן מונפש כמו בדף הבית (מרינה, 11.2026) */}
      <HomeStall className="w-full max-w-[300px] block" />
      <div className="w-full max-w-sm">
        <Suspense>
          <Login />
        </Suspense>
      </div>
      <a href="/" className="min-h-11 inline-flex items-center gap-1 text-xs text-[var(--muted)]">
        עוד אין דוכן? <span className="underline">פותחים אחד בדקות</span>
      </a>
      </div>
      <LegalLinks />
    </main>
  );
}
