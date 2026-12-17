"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HomeStall from "../home-stall";
import { ACTIVATION_PRICE, TEAM_FUND } from "@/lib/pricing";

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

export default function WhatIsPage() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [ref, setRef] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (r && /^[a-z0-9]{3,12}$/i.test(r)) setRef(r);
  }, []);

  const slides: Slide[] = [
    {
      bg: "#EDE4F5",
      title: "בונים דוכן מהטלפון",
      line: "שם, צבעים ומוצרים. כמה דקות, לבד.",
      art: <HomeStall name="הדוכן שלכם" className="w-full max-w-[270px]" />,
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
      line: "מי שרוצה משהו לוחץ \"להזמין\", וההזמנה מגיעה אליכם.",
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
      title: "הכסף שלכם",
      /* מרינה, 17.12.2026: שני חלקים נפרדים, כדי שיהיה ברור מה משלמים ומה
         נשאר אצלכם */
      line: (
        <>
          <span className="block">
            <b>לפתוח את הדוכן:</b> משלמים רק ₪{ACTIVATION_PRICE}
            {TEAM_FUND.active ? ", והכסף הזה מועבר כתמיכה בנבחרת האקרובטיקה." : ", פעם אחת."}
          </span>
          <span className="block mt-2">
            <b>מה שהרווחתם ממכירות נשאר שלכם.</b> אנחנו לא לוקחים שום דבר מהרווח שלכם.
          </span>
        </>
      ),
      art: <CoinsJar />,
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
      document.body.appendChild(b);
      bits.push(b);
    }
    const t = setTimeout(() => bits.forEach((b) => b.remove()), 4400);
    return () => {
      clearTimeout(t);
      bits.forEach((b) => b.remove());
    };
  }, [last]);

  const next = () => setI((n) => Math.min(n + 1, slides.length - 1));
  const prev = () => setI((n) => Math.max(n - 1, 0));

  function start() {
    try {
      sessionStorage.setItem("duchan-draft", JSON.stringify({ step: 1, ref }));
    } catch {}
    router.push("/onboarding");
  }

  return (
    <main
      className="min-h-[100dvh] flex flex-col transition-colors duration-300"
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
      {/* פסי התקדמות + סגירה */}
      <div className="w-full max-w-md mx-auto px-gutter pt-4 flex items-center gap-3">
        <div className="flex-1 flex gap-1.5" aria-hidden>
          {slides.map((_, n) => (
            <span key={n} className="h-1.5 flex-1 bg-black/10 overflow-hidden">
              <span className="block h-full bg-[var(--ink)] transition-[width] duration-300" style={{ width: n <= i ? "100%" : "0%" }} />
            </span>
          ))}
        </div>
        <a href="/" aria-label="סגירה" className="w-10 h-10 flex items-center justify-center text-[22px] leading-none" data-testid="what-close">
          ×
        </a>
      </div>

      {/* הכרטיס: נגיעה בכל מקום מתקדמת (חוץ מבכרטיס האחרון) */}
      <button
        type="button"
        onClick={last ? undefined : next}
        className="flex-1 w-full max-w-md mx-auto px-gutter flex flex-col items-center justify-center text-center cursor-default"
        aria-label={last ? s.title : `${s.title}. לכרטיס הבא`}
        data-testid="what-slide"
        data-slide={i}
      >
        <div key={i} className="what-in w-full flex justify-center h-[210px] items-end [&>*]:max-h-[210px]">{s.art}</div>
        <h1 key={`t${i}`} className="what-in text-[30px] font-black leading-tight mt-6">{s.title}</h1>
        <p className="text-[16px] leading-relaxed mt-2 max-w-[20rem] text-[var(--ink)]">{s.line}</p>
        <span className="text-[12.5px] text-[var(--muted)] mt-3">{i + 1} מתוך {slides.length}</span>
      </button>

      <div className="w-full max-w-md mx-auto px-gutter pb-8 pt-2 flex flex-col gap-2">
        {last ? (
          <>
            <button onClick={start} className="btn btn-primary w-full" data-testid="what-start">
              לפתוח דוכן ←
            </button>
            <a href="/story" className="text-center text-[13.5px] underline py-2" data-testid="what-parents">
              להורים: כל הפרטים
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
    </div>
  );
}

function Handoff() {
  return (
    <svg viewBox="0 0 240 200" width="240" height="200" aria-hidden>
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

function CoinsJar() {
  return (
    <svg viewBox="0 0 160 200" width="160" height="200" aria-hidden>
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
