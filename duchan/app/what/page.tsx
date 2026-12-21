"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HomeStall from "../home-stall";
import Icon, { type IconName } from "../icons";
import { ACTIVATION_PRICE } from "@/lib/pricing";
import { WHAT_SEEN } from "./seen";
import { THEMES, type ThemeKey } from "@/lib/themes";
import { patternCss, type PatternKey } from "@/lib/looks";

/**
 * "מה זה דוכן?" בחמישה כרטיסים, כמו סטורי.
 *
 * מרינה, 17.12.2026: "מה זה דוכן אמור לקחת אותי למשהו ויזואלי וכיפי שמסביר,
 * לא האתר הארוך בגלילה". כל כרטיס: ציור אחד ומשפט אחד. נוגעים במסך או
 * מחליקים כדי להתקדם, הפסים למעלה מראים איפה אנחנו, ובסוף "לפתוח דוכן".
 * הסיפור הארוך (/story) נשאר, כקישור קטן להורים בכרטיס האחרון.
 *
 * ?ref=<slug> עובר הלאה ליצירת הדוכן, כמו בדף הבית.
 */

type Slide = { bg: string; title: string; line: React.ReactNode; art: React.ReactNode };

/** ההודעה שהילדים שולחים להורים מהכרטיס האחרון */
const PARENTS_MSG = `היי! אני רוצה לפתוח דוכן 🛍️
זו חנות קטנה באינטרנט לילדים: מעלים מוצרים מהטלפון (סקווישים, צמידים, ציורים...), שולחים לינק לחברים, וההזמנות מגיעות בוואטסאפ.

• לבנות את הדוכן זה בחינם
• כדי לפתוח אותו להזמנות, ההורים מאשרים ומשלמים ₪${ACTIVATION_PRICE} פעם אחת, שמועברים כתרומה
• כל הרווח נשאר אצלי, הם לא לוקחים עמלה
• הטלפון שלי והכתובת לא מופיעים בדוכן, והדוכן לא מופיע בגוגל

כל הפרטים להורים: https://duchan.app/story`;

export default function WhatIsPage() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [ref, setRef] = useState<string | null>(null);
  // הגיעו מ"לפתוח דוכן" בדף הבית: בסוף ממשיכים להקמה, ואפשר לדלג
  const [go, setGo] = useState(false);
  const touchX = useRef<number | null>(null);
  const confettiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("ref");
    if (r && /^[a-z0-9]{3,12}$/i.test(r)) setRef(r);
    setGo(sp.get("go") === "1");
  }, []);

  const slides: Slide[] = [
    /* מרינה, 20.12.2026: "חסר השלב הראשון, מה זה בעצם דוכן, ואחר כך רעיונות
       מה אפשר למכור" */
    {
      bg: "#F3EDF7",
      title: "מה זה דוכן?",
      line: "חנות קטנה באינטרנט, שלכם. מעלים מה שרוצים למכור, וחברים מזמינים מהטלפון.",
      art: <WhatIsStall />,
    },
    {
      bg: "#FFF3E0",
      title: "מה אפשר למכור?",
      line: "כמעט הכול: משהו שיצרתם, משהו טעים, או דברים שכבר לא צריך.",
      art: <SellIdeas />,
    },
    {
      bg: "#EDE4F5",
      /* מרינה, 17.12.2026: "מעצבים את הדוכן איך שבא לכם, ולעשות אנימציה של
         כל מיני דברים נחמדים שיש בעיצוב" */
      title: "מעצבים את הדוכן איך שבא לכם",
      line: "צבעים, רקעים, סגנונות ותמונה משלכם. ומוסיפים מוצרים מהטלפון, בכמה דקות.",
      art: <DesignShow />,
    },
    {
      bg: "#E3F1E4",
      title: "שולחים לינק לחברים",
      line: "בוואטסאפ, בסטטוס או בכיתה. כל מי שנכנס רואה את הדוכן.",
      art: <PhoneChat />,
    },
    {
      bg: "#FFF1D6",
      title: "דינג! הזמנה חדשה",
      /* איך זה עובד באמת (מרינה: "לציין שההזמנה מגיעה לוואטסאפ? איך בעצם
         זה עובד צריך לכתוב"): ההזמנה מגיעה ללשונית "הזמנות" באפליקציה, ומשם
         מדברים עם הקונה בוואטסאפ */
      line: "הקונה בוחר מוצרים ולוחץ \"שליחת ההזמנה\". ההזמנה מגיעה אליכם ללשונית \"הזמנות\", ומשם כותבים לקונה בוואטסאפ ומסכמים תשלום ומסירה.",
      art: <OrderPing />,
    },
    {
      bg: "#FCE4EC",
      title: "מוסרים, ומקבלים את הכסף",
      line: "הקונה משלם לכם בביט. מוסרים עם הורה או חבר, אף פעם לא לבד.",
      art: <Handoff />,
    },
    {
      bg: "#F6F0E8",
      /* מרינה, 17.12.2026: "המסך הסופי לא ברור מה זה 'הכסף שלכם', צריך להיות
         אז מה צריך לעשות, סוג של סיכום" */
      title: "אז מה עושים?",
      line: (
        <ol className="text-right inline-flex flex-col gap-2 mt-1" data-testid="what-summary">
          {[
            <>בונים דוכן ומוסיפים מוצרים. <b>בחינם.</b></>,
            <>ההורים מאשרים ומשלמים <b>₪{ACTIVATION_PRICE} פעם אחת</b>, שמועברים כתרומה.</>,
            <>שולחים את הלינק לחברים, ומוכרים. <b>כל הרווח שלכם</b>, אנחנו לא לוקחים ממנו כלום.</>,
          ].map((t, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-[var(--ink)] text-white text-[12px] font-bold mt-0.5">{i + 1}</span>
              <span className="text-[15px] leading-snug">{t}</span>
            </li>
          ))}
        </ol>
      ),
      art: <CoinsJar small />,
    },
  ];
  const last = i === slides.length - 1;
  const s = slides[i];

  /* קונפטי על כל המסך כשמגיעים לכרטיס האחרון (מרינה, 17.12.2026) */
  useEffect(() => {
    if (!last) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const cols = ["#B89AC8", "#E3C26F", "#A8A46D", "#F2A7B8", "#9B6D3E", "#7CA9F5"];
    const bits: HTMLElement[] = [];
    for (let n = 0; n < 70; n++) {
      const b = document.createElement("span");
      b.className = "what-confetti";
      b.setAttribute("aria-hidden", "true");
      b.style.left = `${Math.random() * 100}vw`;
      b.style.background = cols[n % cols.length];
      b.style.animationDelay = `${Math.random() * 0.6}s`;
      b.style.animationDuration = `${2.2 + Math.random() * 1.4}s`;
      b.style.setProperty("--drift", `${Math.random() * 80 - 40}px`);
      b.style.setProperty("--spin", `${360 + Math.random() * 720}deg`);
      if (n % 3 === 0) b.style.borderRadius = "999px";
      // מאחורי הטקסט והכפתור, לא מעליהם (מרינה, 12.2026)
      b.style.position = "absolute";
      (confettiRef.current ?? document.body).appendChild(b);
      bits.push(b);
    }
    const t = setTimeout(() => bits.forEach((b) => b.remove()), 4400);
    return () => {
      clearTimeout(t);
      bits.forEach((b) => b.remove());
    };
  }, [last]);

  // מי שהגיע עד הכרטיס האחרון כבר יודע מה זה דוכן: בפעם הבאה "לפתוח דוכן" הולך ישר להקמה
  useEffect(() => {
    if (!last) return;
    try {
      localStorage.setItem(WHAT_SEEN, "1");
    } catch {}
  }, [last]);

  const next = () => setI((n) => Math.min(n + 1, slides.length - 1));
  const prev = () => setI((n) => Math.max(n - 1, 0));

  function start() {
    try {
      localStorage.setItem(WHAT_SEEN, "1");
      sessionStorage.setItem("duchan-draft", JSON.stringify({ step: 1, ref }));
    } catch {}
    router.push("/onboarding");
  }

  return (
    <main
      className="relative isolate overflow-hidden min-h-[100dvh] flex flex-col transition-colors duration-300"
      style={{ background: s.bg }}
      data-testid="what-is"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        // עברית: מחליקים ימינה (אצבע זזה ימינה) = הבא, כמו לדפדף ספר מימין לשמאל
        if (dx > 50) next();
        else if (dx < -50) prev();
      }}
    >
      {/* קונפטי של הכרטיס האחרון: שכבה מאחורי כל התוכן */}
      <div ref={confettiRef} className="absolute inset-x-0 top-0 h-[46%] z-0 pointer-events-none overflow-hidden" aria-hidden />
      {/* פסי התקדמות + סגירה */}
      <div className="relative z-10 w-full max-w-md mx-auto px-gutter pt-4 flex items-center gap-3">
        <div className="flex-1 flex gap-1.5" aria-hidden>
          {slides.map((_, n) => (
            <span key={n} className="h-1.5 flex-1 bg-black/10 overflow-hidden">
              <span className="block h-full bg-[var(--ink)] transition-[width] duration-300" style={{ width: n <= i ? "100%" : "0%" }} />
            </span>
          ))}
        </div>
        {go && !last ? (
          <button onClick={start} className="min-h-10 px-1 text-[13px] underline shrink-0" data-testid="what-skip">
            דילוג
          </button>
        ) : (
        <a href="/" aria-label="סגירה" className="w-10 h-10 flex items-center justify-center text-[22px] leading-none" data-testid="what-close">
            ×
          </a>
        )}
      </div>

      {/* הכרטיס: נגיעה בכל מקום מתקדמת (חוץ מבכרטיס האחרון) */}
      <button
        type="button"
        onClick={last ? undefined : next}
        className="relative z-10 flex-1 w-full max-w-md mx-auto px-gutter flex flex-col items-center justify-center text-center cursor-default"
        aria-label={last ? s.title : `${s.title}. לכרטיס הבא`}
        data-testid="what-slide"
        data-slide={i}
      >
        {/* במה אחת לכל הציורים: עיגול רך מאחור, אותו גובה בכל כרטיס, כדי
            שהכותרת לא קופצת ממקום למקום (מרינה, 12.2026: "תסדר את המסך") */}
        <div key={i} className="what-in relative w-full flex justify-center items-center h-[270px]">
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[250px] h-[250px] rounded-full bg-white/55" aria-hidden />
          <div className="relative w-full flex justify-center [&>*]:max-h-[262px]">{s.art}</div>
        </div>
        <h1 key={`t${i}`} className="what-in text-[32px] font-black leading-[1.15] mt-7">{s.title}</h1>
        <div className="text-[17px] leading-relaxed mt-3 max-w-[19rem] text-[var(--ink)] opacity-85">{s.line}</div>
      </button>

      <div className="relative z-10 w-full max-w-md mx-auto px-gutter pb-8 pt-2 flex flex-col gap-2">
        {last ? (
          <>
            {/* חץ שמכוון לכפתור: מכאן פותחים את הדוכן */}
            <div className="flex flex-col items-center text-[15px] font-bold -mb-1" data-testid="what-arrow" aria-hidden>
              {go ? "עכשיו פותחים את הדוכן שלכם" : "מוכנים?"}
              <span className="what-arrow text-[30px] leading-none mt-1">↓</span>
            </div>
            <button onClick={start} className="btn btn-primary w-full" data-testid="what-start">
              לפתוח דוכן ←
            </button>
            {/* מרינה, 12.2026: במקום "להורים: כל הפרטים", הודעה שהילדים שולחים
                להורים בוואטסאפ ומסבירה מה זה דוכן. בסוף הודעה, הדף המלא להורים. */}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(PARENTS_MSG)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-center text-[13.5px] underline py-2"
              data-testid="what-parents"
            >
              לשלוח להורים מה זה דוכן
            </a>
          </>
        ) : (
          <button onClick={next} className="btn btn-primary w-full" data-testid="what-next">
            הבא ←
          </button>
        )}
        {i > 0 && (
          <button onClick={prev} className="text-[13px] text-[var(--muted)] underline min-h-10" data-testid="what-back">
            חזרה
          </button>
        )}
      </div>
    </main>
  );
}

/* ── הציורים. פשוטים, בצבעי האפליקציה, ובלי פנים של ילדים ── */

/* דוכן קטן שמחליף עיצוב כל שנייה וחצי: צבעים, רקע, צורת כרטיסים וקאבר */
const LOOKS_SHOW: { theme: ThemeKey; pattern: PatternKey; radius: number; cover: string }[] = [
  { theme: "berry", pattern: "hearts", radius: 14, cover: "linear-gradient(90deg,#F7B6D2,#C9B6F2)" },
  { theme: "mint", pattern: "stars", radius: 22, cover: "linear-gradient(90deg,#A8E6CF,#DCEDC1)" },
  { theme: "galaxy", pattern: "dots", radius: 0, cover: "linear-gradient(90deg,#2B2D6E,#7B4FB8)" },
  { theme: "lemon", pattern: "flowers", radius: 10, cover: "linear-gradient(90deg,#FFE29A,#FFB37E)" },
  { theme: "melon", pattern: "confetti", radius: 22, cover: "linear-gradient(90deg,#FF9A9E,#FECFEF)" },
];

function DesignShow() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setN((x) => (x + 1) % LOOKS_SHOW.length), 1500);
    return () => clearInterval(t);
  }, []);
  const l = LOOKS_SHOW[n];
  const th = THEMES[l.theme];
  const r = `${l.radius}px`;
  return (
    <div className="relative" aria-hidden data-testid="design-show">
      {/* ניצוצות שקופצים בכל החלפה */}
      <span key={`s${n}`} className="what-spark absolute -top-3 -right-3 z-10">
        <svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 1 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill="#E3C26F" stroke="#3B3A36" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      </span>
      <span key={`t${n}`} className="what-spark absolute bottom-6 -left-4 z-10" style={{ animationDelay: ".15s" }}>
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 1 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill="#B39BD0" stroke="#3B3A36" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      </span>
      <div className="w-[200px] bg-[var(--ink)] p-1.5 pb-3" style={{ borderRadius: 24 }}>
        <div className="overflow-hidden h-[196px] transition-[background] duration-500" style={{ borderRadius: 18, background: patternCss(l.pattern, th) }}>
          <div className="h-[38px] transition-[background] duration-500" style={{ background: l.cover }} />
          <div className="flex flex-col items-center -mt-4">
            <span className="w-8 h-8 flex items-center justify-center transition-all duration-500" style={{ background: th.primary, borderRadius: l.radius ? 999 : 0, border: `2px solid ${th.surface}` }}>
              <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 3 l2.6 5.6 l6 .7 l-4.5 4.1 l1.2 6 l-5.3 -3 l-5.3 3 l1.2 -6 l-4.5 -4.1 l6 -.7 z" fill={th.onPrimary} /></svg>
            </span>
            <span className="text-[11px] font-bold mt-0.5 px-1.5 transition-colors duration-500" style={{ color: th.ink, background: th.surface, fontFamily: th.font }}>הדוכן שלכם</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 px-2 mt-2">
            {["#F2A7B8", "#A8D8EA"].map((c, i) => (
              <div key={i} className="p-1.5 transition-all duration-500" style={{ background: th.surface, borderRadius: r, border: th.border }}>
                <div className="h-[46px] flex items-center justify-center" style={{ background: th.thumb, borderRadius: l.radius ? l.radius - 4 : 0 }}>
                  <span className="w-7 h-7 block" style={{ background: c, borderRadius: i ? 6 : 999, border: "1.5px solid #3B3A36" }} />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[9.5px] font-bold" style={{ color: th.ink }}>₪{i ? 12 : 15}</span>
                  <span className="text-[8.5px] font-bold px-1.5 py-0.5 transition-colors duration-500" style={{ background: th.primary, color: th.onPrimary, borderRadius: l.radius ? 999 : 0 }}>לסל</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhoneChat() {
  return (
    <div className="w-[180px] bg-[var(--ink)] p-2 pb-4" style={{ borderRadius: 26 }} aria-hidden>
      <div className="bg-[#ECE5DD] p-3 flex flex-col gap-2 min-h-[200px] justify-end" style={{ borderRadius: 18 }}>
        <div className="what-pop self-end bg-[#DCF8C6] px-2.5 py-1.5 text-[12px] text-right leading-snug" style={{ animationDelay: ".2s" }}>
          תראו את הדוכן שלי!
          <div className="text-[10.5px] text-[#2c7a3f] underline mt-0.5" dir="ltr">duchan.app/s/…</div>
        </div>
        <div className="what-pop self-start bg-white px-2.5 py-1.5 text-[12px]" style={{ animationDelay: ".9s" }}>
          וואו! אני רוצה
        </div>
        <div className="what-pop self-start bg-white px-2.5 py-1.5 text-[12px]" style={{ animationDelay: "1.5s" }}>
          גם אני!!
        </div>
      </div>
    </div>
  );
}

function OrderPing() {
  return (
    <div className="flex flex-col items-center gap-3" aria-hidden>
      {/* פעמון מצלצל */}
      <svg viewBox="0 0 64 64" width="64" height="64" className="what-ring" aria-hidden>
        <path d="M32 10 C20 10 16 20 16 30 V40 L11 47 H53 L48 40 V30 C48 20 44 10 32 10 Z" fill="#F2C94C" stroke="#3B3A36" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="32" cy="8" r="3.5" fill="#3B3A36" />
        <path d="M26 50 Q32 58 38 50" fill="#3B3A36" />
        <path d="M6 22 Q3 30 6 38 M58 22 Q61 30 58 38" stroke="#3B3A36" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
      <div className="what-pop w-[230px] bg-white border-[1.5px] border-[var(--ink)] p-3 text-right" style={{ animationDelay: ".4s" }}>
        <div className="text-[12px] text-[var(--muted)]">הזמנה חדשה · #1</div>
        <div className="text-[15px] font-bold mt-0.5">סקוויש תות × 2</div>
        <div className="text-[13px] mt-0.5">סה&quot;כ ₪30</div>
      </div>
      {/* ומשם לוואטסאפ */}
      <div className="what-pop self-end w-[200px] bg-[#DCF8C6] px-2.5 py-1.5 text-[12px] text-right leading-snug" style={{ animationDelay: "1.2s" }}>
        <span className="block text-[10.5px] text-[#2c7a3f] font-bold">וואטסאפ לקונה</span>
        היי! קיבלתי את ההזמנה. איך נוח לך לשלם?
      </div>
    </div>
  );
}

function Handoff() {
  return (
    <svg viewBox="20 40 200 160" width="300" height="240" overflow="visible" aria-hidden>
      {/* שקית עם מוצר עוברת מצד לצד */}
      <g className="what-swing">
        <rect x="88" y="70" width="64" height="70" rx="6" fill="#B39BD0" stroke="#3B3A36" strokeWidth="2.5" />
        <path d="M104 70 q16 -26 32 0" fill="none" stroke="#3B3A36" strokeWidth="2.5" />
        <circle cx="120" cy="105" r="13" fill="#F2C94C" stroke="#3B3A36" strokeWidth="2" />
        <circle cx="115" cy="103" r="1.8" fill="#3B3A36" />
        <circle cx="125" cy="103" r="1.8" fill="#3B3A36" />
        <path d="M115 109 q5 4 10 0" stroke="#3B3A36" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
      {/* מטבעות בדרך חזרה */}
      {[0, 1, 2].map((n) => (
        <g key={n} className="what-coin" style={{ animationDelay: `${n * 0.35}s` }}>
          <circle cx={60 + n * 60} cy="168" r="11" fill="#F2C94C" stroke="#3B3A36" strokeWidth="2" />
          <text x={60 + n * 60} y="172.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#3B3A36">₪</text>
        </g>
      ))}
      <path d="M20 190 H220" stroke="#3B3A36" strokeWidth="2" strokeLinecap="round" opacity=".25" />
    </svg>
  );
}

function CoinsJar({ small = false }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 160 200" width={small ? 112 : 160} height={small ? 140 : 200} aria-hidden>
      {[0, 1, 2, 3].map((n) => (
        <g key={n} className="pw-coin" style={{ animationDelay: `${n * 0.6}s` }} transform={`translate(${58 + (n % 2) * 44} 0)`}>
          <circle cx="0" cy="18" r="11" fill="#F2C94C" stroke="#3B3A36" strokeWidth="2" />
          <text x="0" y="22.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#3B3A36">₪</text>
        </g>
      ))}
      <path d="M36 78 H124 L118 186 Q80 196 42 186 Z" fill="#DDEFE0" stroke="#3B3A36" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="30" y="68" width="100" height="14" rx="4" fill="#B07D52" stroke="#3B3A36" strokeWidth="2.5" />
      {[[62, 168], [86, 172], [108, 166], [74, 152], [98, 150]].map(([x, y], n) => (
        <circle key={n} cx={x} cy={y} r="10" fill="#F2C94C" stroke="#3B3A36" strokeWidth="1.8" />
      ))}
      <path d="M48 96 V170" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

/** כרטיס ראשון: הדוכן, ושלוש מילים שקופצות מתחתיו */
function WhatIsStall() {
  const tags: [string, string][] = [["חנות קטנה", "#C9B7DA"], ["שלכם", "#F4B8DA"], ["מהטלפון", "#B8DCC4"]];
  return (
    <div className="w-full max-w-[290px] mx-auto">
      <div className="what-pop">
        <HomeStall name="הדוכן שלכם" className="w-full block" />
      </div>
      <div className="flex justify-center gap-2 -mt-1">
        {tags.map(([t, c], i) => (
          <span
            key={t}
            className="what-pop text-[14px] font-bold px-3 py-1.5 whitespace-nowrap"
            style={{ background: c, animationDelay: `${0.35 + i * 0.18}s` }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/** כרטיס שני: רעיונות, אחד אחרי השני */
const IDEAS: [IconName, string][] = [
  ["heart", "סקווישים"],
  ["gem", "צמידים"],
  ["palette", "ציורים"],
  ["cookie", "עוגיות"],
  ["star", "כרטיסי ברכה"],
  ["gift", "דברים שכבר לא צריך"],
];
const IDEA_TINT = ["#F4B8DA", "#C9B7DA", "#FFD98A", "#B8DCC4", "#FFC2A8", "#BFD7F2"];
function SellIdeas() {
  return (
    <div className="grid grid-cols-2 gap-2.5 w-full max-w-[320px] mx-auto" data-testid="what-ideas">
      {IDEAS.map(([icon, label], i) => (
        <div
          key={label}
          className="what-pop bg-white flex items-center gap-2.5 p-2 text-right min-h-[58px]"
          style={{ animationDelay: `${i * 0.12}s` }}
        >
          <span className="w-10 h-10 shrink-0 flex items-center justify-center" style={{ background: IDEA_TINT[i % IDEA_TINT.length] }}>
            <Icon name={icon} size={24} tone="#fff" className="text-[#5B3E78]" />
          </span>
          <span className="text-[15px] font-bold leading-tight">{label}</span>
        </div>
      ))}
    </div>
  );
}
