"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import StallStreet from "./stall-street";
import HelpButton from "./help-button";
import LegalLinks from "./legal-links";
import FindForm from "./find/find-form";
import { WHAT_SEEN } from "./what/seen";

// עמוד הנחיתה: איור, משפט אחד, כפתור אחד. בלי מחיר ובלי צעצועים.
// מרינה, 10.2026, אחרי שנכנסה כמו ילדה: "איזה עמוס זה ולא מובן מה לעשות...
// זה אמור להיות ממש ממש פשוט בלי המחיר אפילו בשלב הזה". המחיר מוסבר
// במקום שבו הוא רלוונטי: במסך הפרסום, בסוף ההקמה.
// ?ref=<slug> — הגיעה מחנות של חברה. השיוך נשמר בטיוטה ועובר ליצירת החנות.

export default function Landing() {
  const router = useRouter();
  const [pause, setPause] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const [from, setFrom] = useState<{ name: string; emoji: string } | null>(null);
  // יש כבר דוכן ומחוברת? הדף הזה חייב לומר את זה לפני הכל.
  const [mine, setMine] = useState<{ name: string; emoji: string } | null>(null);
  /* האם כבר בדקנו אם יש דוכן. עד אז לא מציגים "כבר פתחת דוכן?" — אחרת מי
     שכבר יש לה דוכן רואה את השאלה הזו לשנייה (מרינה: "אם כבר פתחתי דוכן
     אז אתה יודע"). */
  const [checked, setChecked] = useState(false);

  /**
   * מי שכבר מחוברת נחתה כאן וראתה "איך קוראים לדוכן שלך?" — כאילו המערכת
   * לא מכירה אותה. הסשן היה שם כל הזמן; פשוט אף אחד לא שאל אותו.
   */
  useEffect(() => {
    const supa = supabaseBrowser();
    supa.auth.getUser().then(({ data }) => {
      if (!data.user) return setChecked(true);
      supa
        .from("stores")
        .select("display_name, emoji")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle()
        .then(({ data: store }) => {
          if (store) setMine({ name: store.display_name, emoji: store.emoji ?? "🛍️" });
          setChecked(true);
        });
    });
  }, []);

  // קוראים מ-window ולא מ-useSearchParams כדי לא לעטוף את הדף ב-Suspense
  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (!r || !/^[a-z0-9]{3,12}$/i.test(r)) return;
    setRef(r);
    fetch("/api/track/ref", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: r }),
    })
      .then((res) => res.json())
      .then((d) => d?.name && setFrom({ name: d.name, emoji: d.emoji ?? "🛍️" }))
      .catch(() => {});
  }, []);

  function start(e: React.FormEvent) {
    e.preventDefault();
    // מרינה, 12.2026: מי שהגיע דרך דוכן של חבר ולוחץ "לפתוח דוכן" רואה קודם
    // חלון "רגע לפני שפותחים", עם חץ ל"מה זה דוכן?", כדי שיבינו מה הם פותחים.
    // מי שכבר ראה את הכרטיסים (או דילג) לא רואה אותו שוב.
    let seen = false;
    try {
      seen = !!localStorage.getItem(WHAT_SEEN);
    } catch {}
    if (ref && !seen) {
      setPause(true);
      return;
    }
    go();
  }

  function go() {
    try {
      localStorage.setItem(WHAT_SEEN, "1");
    } catch {}
    // רק ההפניה נשמרת. השם נשאל במסך הראשון של ההקמה ולא כאן.
    sessionStorage.setItem("duchan-draft", JSON.stringify({ step: 1, ref }));
    router.push("/onboarding");
  }

  return (
    // המסך עמודה בגובה מסך: התוכן ממורכז באמצע, וקישורי החובה דבוקים למטה.
    <main className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <HelpButton context="פתיחת דוכן" />
      {/* מי שכבר יש לה דוכן: שורה דקה למעלה, לא קופסה באמצע הדף (מרינה,
          12.2026: "בא לי לשפר את המסך הזה שיהיה יותר יפה") */}
      {mine && (
        <a
          href="/dashboard"
          data-testid="my-store-card"
          className="flex items-center gap-2.5 px-gutter py-3 border-b border-[var(--line)] bg-white"
        >
          <span className="text-[20px] leading-none" aria-hidden>{mine.emoji}</span>
          <span className="flex-1 min-w-0 text-[14px] truncate">
            <span className="text-[var(--muted)]">הדוכן שלכם: </span>
            <b>{mine.name}</b>
          </span>
          <span className="shrink-0 bg-[var(--ink)] text-white text-[13px] font-bold px-3.5 py-1.5">לניהול ←</span>
        </a>
      )}
      <div className="flex-1 flex flex-col items-center justify-center px-gutter pt-4 pb-8 gap-5">

      {from && (
        <p data-testid="referred-from" className="relative text-[15px] text-center text-[var(--lavender-deep)] max-w-xs leading-snug">
          הגעתם מ<b>{from.name}</b>. עכשיו תורכם!
        </p>
      )}

      {/* הדוכן על עיגול צבע רך, כדי שלא ירחף על דף ריק */}
      <div className="relative self-stretch -mx-gutter">
        <div className="absolute left-1/2 top-[6%] bottom-[2%] -translate-x-1/2 aspect-square rounded-full bg-[#E6DAF0]" aria-hidden />
        <div className="relative">
          <StallHero name="דוכן" still />
        </div>
      </div>
      <div className="relative text-center -mt-1">
        {/* "דוכן" כבר כתוב על השלט באיור. הכותרת נשארת לקוראי מסך. */}
        <h1 className="sr-only">דוכן</h1>
        {/* מרינה, 17.12.2026: "מוצרים מקוריים?" — שיבינו שאפשר למכור כמעט הכול,
            לא רק דברים ישנים */}
        <p className="text-[16px] leading-relaxed text-[var(--muted)]">
          יש לכם דברים שכבר לא צריך?
          <br />
          מוצרים מקוריים?
        </p>
        <p className="text-[24px] font-black leading-tight mt-2 text-[var(--ink)]">
          פותחים דוכן
          <br />
          ומוכרים לחברים.
        </p>
      </div>

      <form onSubmit={start} className="relative w-full max-w-sm flex flex-col gap-2.5">
        <button className="btn btn-primary w-full" data-testid="home-start">
          לפתוח דוכן ←
        </button>
        {/* מרינה, 11.2026: "חשוב להוסיף מה זה דוכן? ואז כפתור לדף הבית
            המרקטינגי". הסיפור המלא (/story) — להורים ולמי שעוד מתלבט/ת. משם
            יש דרך חזרה לכאן, בכותרת ובסוף הסיפור. */}
        {/* מרינה, 17.12.2026: "מה זה דוכן אמור לקחת אותי למשהו ויזואלי וכיפי
            שמסביר, לא האתר הארוך בגלילה". חמישה כרטיסים (/what); הסיפור
            הארוך (/story) נשאר משם כקישור להורים. וגם: "צריך להיות לא בכפתור
            אלא בטקסט" — כפתור אחד בדף, "לפתוח דוכן". */}
        <div className="flex justify-center gap-6">
        <a href={ref ? `/what?ref=${ref}` : "/what"} className="text-center t-small underline text-[var(--ink)] min-h-11 inline-flex items-center justify-center" data-testid="home-what-is">
          מה זה דוכן?
        </a>
        <a href="/guides" className="text-center t-small underline text-[var(--ink)] min-h-11 inline-flex items-center justify-center" data-testid="home-guides">
          מדריכים בסרטונים
        </a>
        </div>
      </form>

      {checked && !mine && (
        <a href="/login" className="t-small text-[var(--ink)] -mt-3 py-2">
          כבר פתחתם דוכן? <span className="underline font-medium">כניסה</span>
        </a>
      )}

      {/* מרינה, 12.2026: בטיקטוק הלינק לא לחיץ. מי שראה דוכן בסרטון מגיע לכאן
          וכותב את מילת הקוד (lib/store-code.ts). */}
      <section className="w-full max-w-sm border-t border-[var(--line)] pt-4 flex flex-col items-center gap-2" data-testid="home-find">
        <p className="t-small text-[var(--muted)]">מחפשים דוכן? כתבו שם או מילת קוד</p>
        <FindForm compact />
      </section>

      </div>
      {/* לגוגל ולמי שמחפש "duchan" (מרינה, 12.2026): שם, כתובת ומה זה, בשורה אחת */}
      <p className="mt-auto text-center text-[11.5px] text-[var(--faint)] pt-6 px-gutter" data-testid="home-seo-line">
        <span dir="ltr">duchan.app</span> · דוכן: חנות קטנה באינטרנט לילדים ולבני נוער
      </p>
      <LegalLinks className="!mt-0 !pt-2" />
      <script
        type="application/ld+json"
        // מה זה האתר, בשפה שגוגל מבין: שם, שמות נוספים שמחפשים, וחיפוש דוכן לפי מילת קוד
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                name: "דוכן",
                alternateName: ["duchan", "duchan.app", "דוכן.app", "דוכן אפליקציה"],
                url: "https://duchan.app/",
                inLanguage: "he",
                description: "ילדים ובני נוער פותחים חנות קטנה באינטרנט מהטלפון ומוכרים לחברים.",
              },
              {
                "@type": "Organization",
                name: "דוכן",
                alternateName: "duchan",
                url: "https://duchan.app/",
                logo: "https://duchan.app/icon-512.png",
              },
            ],
          }),
        }}
      />

      {pause && (
        <>
          <div className="fixed inset-0 bg-black/45 z-[90]" onClick={() => setPause(false)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            data-testid="before-open"
            className="kp-sheet-up fixed bottom-0 inset-x-0 max-w-md mx-auto z-[91] bg-white px-gutter pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center flex flex-col items-center gap-3"
          >
            <h2 id="pause-title" className="text-[22px] font-black leading-tight">רגע לפני שפותחים דוכן</h2>
            <p className="text-[14.5px] text-[var(--muted)] leading-relaxed max-w-xs">
              בחצי דקה רואים מה זה דוכן, מה אפשר למכור ואיך זה עובד.
            </p>
            <span className="what-arrow text-[34px] leading-none" aria-hidden>↓</span>
            <a href={`/what?go=1&ref=${ref}`} className="btn btn-primary w-full" data-testid="before-open-what">
              מה זה דוכן? ←
            </a>
            <button onClick={go} className="text-[13.5px] underline min-h-11" data-testid="before-open-skip">
              כבר יודעים, ממשיכים לפתוח
            </button>
          </div>
        </>
      )}
    </main>
  );
}
