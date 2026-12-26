"use client";

import HomeStall from "../home-stall";
import LegalLinks from "../legal-links";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import PhoneVerify from "../phone-verify";
import NameLogin from "../name-login";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PIN_LATER_KEY, NAME_DEVICE_KEY, safeNext } from "@/lib/pin-client";

// כניסה עם שם וסיסמה, או עם מספר טלפון וקוד בהודעה. אין מייל.
//
// מי שנרשמה בעבר במייל נכנסת כאן עם אותו מספר וואטסאפ שרשום בחנות שלה,
// והשרת מחבר את המספר לחשבון הקיים. אין מסך "העברה" ואין מה להסביר לה.

function Login() {
  const params = useSearchParams();
  /** שם וסיסמה, אלא אם במכשיר הזה נכנסו עד היום עם מספר טלפון */
  const [byPhone, setByPhone] = useState<boolean | null>(null);
  /** שכחו סיסמה: אחרי הקוד בהודעה בוחרים חדשה */
  const [forgot, setForgot] = useState(false);
  const [empty, setEmpty] = useState(false);
  useEffect(() => { try { setByPhone(!localStorage.getItem(NAME_DEVICE_KEY) && !!localStorage.getItem("duchan-last-phone")); } catch { setByPhone(false); } }, []);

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

  if (empty)
    return (
      <div className="w-full flex flex-col gap-3 text-center" data-testid="no-stall-for-phone">
        <h1 className="t-title">אין דוכן עם המספר הזה</h1>
        <p className="t-sub">אולי נרשמתם עם שם וסיסמה?</p>
        <button onClick={async () => { await supabaseBrowser().auth.signOut({ scope: "local" }).catch(() => {}); try { localStorage.removeItem("duchan-last-phone"); } catch { /* אין אחסון */ } setEmpty(false); setByPhone(false); }} className="btn btn-primary" data-testid="empty-to-name">כניסה עם שם וסיסמה</button>
        <a href="/onboarding" className="btn btn-secondary" data-testid="empty-to-new">לפתוח דוכן חדש</a>
      </div>
    );
  if (byPhone === null) return null;
  if (!byPhone) return <NameLogin onIn={() => window.location.assign(safeNext(params.get("next")))} onPhone={(f) => { setForgot(f); setByPhone(true); }} />;

  return (
    <>
    <PhoneVerify
      title="כניסה לדוכן"
      subtitle="מקלידים מספר, מקבלים קוד. זהו."
      cta="לשלוח לי קוד"
      onVerified={({ hasStore, invite, offerPin }) => {
        // ניווט מלא ולא router.replace: הסשן נוצר בשרת ונשלח כעוגייה בתשובה
        // של ה-fetch. ניווט צד-לקוח לא טוען מחדש את הקליינט של Supabase,
        // והדשבורד עולה ריק כי הוא עדיין חושב שאף אחת לא מחוברת.
        const raw = params.get("next");
        const next = raw ? safeNext(raw) : null;
        // נכנסו עם מספר, ואין לו דוכן: לא שולחים אותם להקמה כאילו הדוכן שלהם נעלם
        if (!hasStore && !invite && !next) { setEmpty(true); return; }
        // הזמנה לדוכן משותף שמחכה למספר הזה (0057)
        const to = next ?? (hasStore ? "/dashboard" : invite ? `/join/${invite}` : "/onboarding");
        // פעם אחת אחרי כניסה בסמס מציעים שם וסיסמה, ובפעם הבאה נכנסים בלי הודעה
        if (forgot && hasStore) { window.location.assign("/pin?next=/dashboard"); return; }
        let later = false;
        try { later = Number(localStorage.getItem(PIN_LATER_KEY) ?? 0) > Date.now(); } catch { /* אין אחסון */ }
        window.location.assign(offerPin && !later ? `/pin?offer=1&next=${encodeURIComponent(to)}` : to);
      }}
    />
    <button onClick={() => setByPhone(false)} className="block w-full text-center t-small underline min-h-11 mt-2" data-testid="to-name-login">כניסה עם שם וסיסמה</button>
    </>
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
