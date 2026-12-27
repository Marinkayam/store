"use client";

import VerifyNumber from "@/app/activate/verify-number";
import { ParentSafetyCard } from "@/app/dashboard/safety-tips";
import { useState } from "react";
import ClosedStall from "@/app/activate/closed-stall";
import PaymentWait from "@/app/activate/payment-wait";
import HomeStall from "@/app/home-stall";
import Icon, { type IconName } from "@/app/icons";
import { LearnsTable, SafetyList } from "@/app/price/sections";
import { displayPhone } from "@/lib/phone";
import { BIT_REQUEST, FUND_LINE, PAY_BIT_FIXED, PAY_PAYBOX_GROUP, TEAM_FUND } from "@/lib/pricing";
import ExplainerVideo from "@/app/explainer-video";

/**
 * הדף להורה. מרינה, 11.2026: "הבעיה שילדים נתקעים עליה זה העברה של הכסף
 * בביט… הסבר מדויק ופשוט עם לינק… על מה הולך הכסף, שזה חד פעמי, והחנות
 * פעילה ואפשר להיות יזם".
 *
 * הסדר: מה נבנה (עם הדוכן עצמו) → מה זה → על מה הכסף → מה לומדים →
 * בטיחות → איך משלמים, צעד אחר צעד → "שילמתי". פונים להורה ברבים.
 *
 * 22.11.2026: דמי הפתיחה עוברים למשלחת של הנבחרת (TEAM_FUND). לכן פייבוקס,
 * שמגיע לקבוצה של המשלחת ישר, הוא הדרך הראשית, וביט הוא הדרך השנייה.
 */

type State = "open" | "pending" | "live" | "invalid";

export default function ParentView(p: {
  valid: boolean;
  slug: string;
  token: string;
  storeId: string;
  /** עוד אין מספר שהקונים כותבים אליו: ההורה מוסיף אותו כאן */
  needNumber: boolean;
  name: string;
  state: State;
  storeHref: string;
  price: number;
  fullPrice: number;
  isLaunch: boolean;
  bitUrl: string;
  payboxUrl: string;
  ownerWhatsapp: string;
}) {
  const [state, setState] = useState<State>(p.state);
  const [method, setMethod] = useState<"bit" | "paybox">(PAY_BIT_FIXED ? "bit" : "paybox");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [needNumber, setNeedNumber] = useState(p.needNumber);

  const copy = (key: string, text: string) =>
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(key);
        setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
      },
      () => {}
    );
  const wa = (text: string) => `https://wa.me/${p.ownerWhatsapp}?text=${encodeURIComponent(text)}`;
  const phoneLocal = displayPhone(p.ownerWhatsapp);

  async function claim() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/parent/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: p.slug, t: p.token, method, ref }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "משהו השתבש. אפשר לנסות שוב");
      setState(d.state === "live" ? "live" : "pending");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "משהו השתבש. אפשר לנסות שוב");
    } finally {
      setBusy(false);
    }
  }

  if (!p.valid)
    return (
      <Shell>
        <div className="text-center flex flex-col items-center gap-3 pt-6" data-testid="parent-invalid">
          <HomeStall name="?" empty className="w-full max-w-[280px] block" />
          <h1 className="text-[22px] font-black">הלינק לא שלם</h1>
          <p className="text-[14px] text-[var(--muted)] leading-relaxed max-w-xs">
            כנראה חסר בו חלק. אפשר לבקש שישלחו אותו שוב מתוך הדוכן, או לכתוב לנו ונעזור.
          </p>
          <a href={wa("היי! קיבלתי לינק להורים של דוכן והוא לא נפתח")} className="mt-1 bg-[var(--whatsapp)] text-white px-5 py-3 text-[14px] font-bold">
            לכתוב לנו בוואטסאפ
          </a>
        </div>
      </Shell>
    );

  return (
    <Shell>
      {/* ── מה נבנה ── */}
      <section className="text-center">
        {/* לפני התשלום הדוכן מכוסה, כמו שהילדים רואים אותו: סגור עד שמשלמים */}
        {/* גם אחרי "שילמנו" הוא נשאר מכוסה: סימון הוא לא פתיחה (מרינה, 27.12.2026) */}
        {state === "open" ? (
          <ClosedStall name={p.name} className="w-full max-w-[320px] mx-auto" />
        ) : state === "pending" ? null : (
          <HomeStall name={p.name} celebrate={state === "live"} className="w-full max-w-[320px] mx-auto block" />
        )}
        {state === "live" ? (
          <>
            <h1 className="text-[26px] font-black leading-tight mt-1" data-testid="parent-live">הדוכן פתוח!</h1>
            <p className="text-[14px] text-[var(--muted)] leading-relaxed mt-2">
              הדוכן &quot;{p.name}&quot; מקבל עכשיו הזמנות. תודה שאתם שם בשבילם.
            </p>
          </>
        ) : state === "pending" ? (
          <>
            {/* בלי "תודה! קיבלנו": ההורה רק סימן ששלח, ואנחנו עוד לא ראינו את
                הכסף. "קיבלנו" נקרא כאילו התשלום הגיע (מרינה, 12.2026). נשאר רק
                ההסבר מה קורה עכשיו, בצבע של "בהמתנה" ולא של "הצליח". */}
            <div data-testid="parent-pending">
              <h1 className="text-[24px] font-black leading-tight">הדוכן עדיין סגור</h1>
              <p className="text-[14.5px] text-[var(--muted)] leading-relaxed mt-1.5 mb-4">
                סימנתם ששילמתם, ועכשיו אנחנו בודקים שהתשלום הגיע. כשהוא מגיע, אנחנו פותחים את הדוכן להזמנות.
              </p>
              <PaymentWait name={p.name} />
              <p className="text-[13.5px] leading-relaxed mt-3">
                לרוב זה לוקח כמה שעות. לא צריך לשלם שוב ולא צריך לעשות שום דבר נוסף.
              </p>
            </div>
          </>
        ) : (
          <>
            <p className="text-[13px] font-bold text-[var(--lavender-deep)] mt-1">להורים</p>
            <h1 className="text-[26px] font-black leading-tight">נבנה אצלכם דוכן!</h1>
            <p className="text-[14.5px] text-[var(--muted)] leading-relaxed mt-2">
              הדוכן &quot;{p.name}&quot; סגור כרגע.
              <b className="block text-[var(--ink)] mt-1">משלמים ₪{p.price} פעם אחת כדי לפתוח אותו להזמנות.</b>
            </p>
          </>
        )}
        <div className="flex flex-col gap-2 mt-4">
          {state === "open" && (
            <a href={needNumber ? "#number" : "#pay"} className="bg-[var(--ink)] text-white py-3.5 text-[15px] font-bold" data-testid="parent-to-pay">
              {needNumber ? "לפתוח את הדוכן ←" : "איך משלמים ←"}
            </a>
          )}
          <a href={p.storeHref} target="_blank" rel="noreferrer" className="border-[1.5px] border-[var(--ink)] py-3 text-[14px] font-bold">
            לראות את הדוכן
          </a>
        </div>
      </section>

      {/* כל הדף בדקה, בסרטון — למי שמעדיף לשמוע. רק לפני התשלום. */}
      {state === "open" && <ExplainerVideo which="parents" className="mt-6" />}

      {/* אחרי "שילמנו" (ואחרי שנפתח) ההורה כבר החליט/ה. ההסבר על דוכן, על
          ה-₪ ועל יזמות היה שם רק כדי לשכנע, ומתחת לבאנר הוא עשה את המסך עמוס
          (מרינה, 12.2026). נשארים: מה קורה עכשיו, הדוכן, והבטיחות בקיפול. */}
      {state === "open" && (
        <>
        {/* ── מה זה ── */}
        <section className="mt-9">
          <h2 className="text-[18px] font-black mb-3">מה זה דוכן?</h2>
          <div className="flex flex-col border-t border-[var(--line)]">
            <Row icon="shop" title="חנות קטנה באינטרנט" body="מעלים מוצרים מהטלפון ושולחים לינק." />
            <Row icon="chat" title="ההזמנות מגיעות בוואטסאפ" body="הקונים כותבים לילדים, ומסכמים תשלום ואיסוף." />
            <Row icon="coins" title="כל הרווח נשאר אצלם" body="אנחנו לא לוקחים עמלה." />
          </div>
        </section>

        {/* ── על מה הכסף ── */}
        <section className="mt-9" data-testid="parent-why">
          <h2 className="text-[18px] font-black mb-3">על מה ה-₪{p.price}?</h2>
          <div className="bg-white border-[1.5px] border-[var(--ink)] p-4">
            <div className="flex items-baseline gap-2">
              <span className="text-[40px] font-black leading-none">₪{p.price}</span>
              {p.isLaunch && <s className="text-[18px] text-[var(--faint)]">₪{p.fullPrice}</s>}
              <span className="text-[14px] font-bold">פעם אחת</span>
            </div>
            <ul className="mt-3 flex flex-col gap-2.5">
              <Check>בלי מנוי ובלי חיוב חודשי.</Check>
              <Check>הדוכן נפתח להזמנות ונשאר פתוח.</Check>
              {FUND_LINE
                ? <Check><span data-testid="parent-fund">{FUND_LINE}</span></Check>
                : <Check>מכסה את האחסון של התמונות, הודעות ה-SMS לכניסה, ובדיקה שלנו של כל דוכן לפני שהוא נפתח.</Check>}
            </ul>
          </div>
        </section>

        </>
      )}

      {/* ── בטיחות ── */}
      {/* מרינה, 12.2026: הדף לפני התשלום היה ארבעה מסכים של גלילה. הבטיחות
          היא אותו כרטיס כמו אחרי התשלום (שלושה כללים גלויים, השאר בלחיצה),
          ו"להיות יזמים" מקופל. */}
      <div className={state === "open" ? "mt-9" : "mt-6"}>
        <ParentSafetyCard more={<SafetyList />} />
      </div>
      {state === "open" && (
        <details className="mt-4 border-y border-[var(--line)]" data-testid="parent-learns">
          <summary className="min-h-12 flex items-center justify-between cursor-pointer text-[15px] font-black list-none">
            להיות יזמים: מה לומדים בדרך
            <span className="text-[var(--muted)] text-[13px] font-normal">לפתוח</span>
          </summary>
          <div className="pb-4">
            <LearnsTable />
          </div>
        </details>
      )}

      {/* ── המספר להזמנות. נרשמים בלי מספר (12.2026), וההורה מוסיף אותו ── */}
      {needNumber && state !== "live" && (
        <section id="number" className="mt-10 pt-6 border-t border-[var(--line)] scroll-mt-4" data-testid="parent-number">
          <p className="text-[13px] font-bold text-[var(--lavender-deep)] text-center mb-1">{state === "open" ? "צעד 1 מתוך 2" : "נשאר דבר אחד"}</p>
          <VerifyNumber storeId={p.storeId} token={p.token} onDone={() => { setNeedNumber(false); setTimeout(() => document.getElementById("pay")?.scrollIntoView({ behavior: "smooth" }), 100); }} />
        </section>
      )}

      {/* ── איך משלמים ── */}
      {state === "open" && needNumber && (
        <p className="mt-6 pt-4 border-t border-[var(--line)] text-[15px] text-[var(--muted)] text-center" data-testid="pay-after-number">צעד 2: משלמים ₪{p.price}, אחרי שמוסיפים מספר.</p>
      )}
      {state === "open" && !needNumber && (
        <section id="pay" className="mt-10 scroll-mt-4" data-testid="parent-pay">
          <h2 className="text-[20px] font-black">איך משלמים</h2>
          <p className="text-[13.5px] text-[var(--muted)] mt-1">שלושה צעדים, פחות מדקה.</p>
          {/* מרינה, 17.12.2026: התשלום עובר קודם בביט, בבקשת תשלום שהסכום כבר
              בתוכה. פייבוקס נשאר כדרך שנייה, למי שאין ביט. */}
          {PAY_BIT_FIXED && p.bitUrl ? (
            <ol className="mt-3 border-y border-[var(--line)]">
              <Step n={1} title={`לוחצים, וביט נפתח עם בקשה של ₪${p.price}`}>
                <a href={p.bitUrl} target="_blank" rel="noreferrer" className="mt-2 block bg-[var(--ink)] text-white py-3 text-center text-[14px] font-bold" data-testid="parent-bit">
                  לתשלום ₪{p.price} בביט ←
                </a>
                <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-2">
                  הבקשה היא מ{BIT_REQUEST.requester}, שמנהלת את דוכן, בשם &quot;תמיכה בספורט&quot;.
                  {TEAM_FUND.active && " הכסף עובר ממנה למשלחת."}
                </p>
              </Step>
              <Step n={2} title={`הסכום כבר בפנים. מאשרים את התשלום`}>
                <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-1">אם יש מקום להערה, כותבים את שם הדוכן:</p>
                <CopyBox label={p.name} done={copied === "name"} onCopy={() => copy("name", p.name)} testid="parent-copy-name" />
              </Step>
              <Step n={3} title="חוזרים לכאן ולוחצים ״שילמנו״" last />
            </ol>
          ) : (
            <ol className="mt-3 border-y border-[var(--line)]">
              <Step n={1} title={`לוחצים על הכפתור ונכנסים לקבוצה ״${PAY_PAYBOX_GROUP}״ בפייבוקס`}>
                {p.payboxUrl && (
                  <a href={p.payboxUrl} target="_blank" rel="noreferrer" className="mt-2 block bg-[var(--ink)] text-white py-3 text-center text-[14px] font-bold" data-testid="parent-paybox">
                    לקבוצה בפייבוקס ←
                  </a>
                )}
                <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-2">
                  {TEAM_FUND.active ? "זו הקבוצה של המשלחת, והכסף מגיע אליה ישר. " : ""}השימוש בפייבוקס בחינם.
                </p>
              </Step>
              <Step n={2} title={`סכום: ₪${p.price}. בהערה כותבים את שם הדוכן`}>
                <CopyBox label={p.name} done={copied === "name"} onCopy={() => copy("name", p.name)} testid="parent-copy-name" />
              </Step>
              <Step n={3} title="משלמים, וחוזרים לכאן ללחוץ ״שילמנו״" last />
            </ol>
          )}

          <details className="mt-2 bg-white border border-[var(--line)]" data-testid="parent-other-way">
            <summary className="min-h-12 px-4 flex items-center text-[13.5px] font-bold cursor-pointer">
              {PAY_BIT_FIXED ? "אין ביט? אפשר בפייבוקס" : "אין פייבוקס? אפשר בביט"}
            </summary>
            <div className="px-4 pb-4 text-[13px] text-[var(--muted)] leading-relaxed">
              {PAY_BIT_FIXED ? (
                <>
                  נכנסים לקבוצה ״{PAY_PAYBOX_GROUP}״ בפייבוקס, משלמים ₪{p.price} וכותבים בהערה את שם הדוכן.
                  {TEAM_FUND.active && " הכסף מגיע ישר למשלחת."}
                  {p.payboxUrl && (
                    <a href={p.payboxUrl} target="_blank" rel="noreferrer" className="mt-2.5 block bg-[var(--ink)] text-white py-3 text-center text-[14px] font-bold" data-testid="parent-paybox">
                      לקבוצה בפייבוקס ←
                    </a>
                  )}
                </>
              ) : (
                <>
                  {p.bitUrl
                    ? <>לוחצים, ביט נפתח, מקלידים ₪{p.price} וכותבים בהערה את שם הדוכן.</>
                    : <>פותחים את ביט, לוחצים ״העברה״, מקלידים את המספר ו-₪{p.price}, וכותבים בהערה את שם הדוכן.</>}
                  {TEAM_FUND.active && <> ביט מגיע אלינו, ואנחנו מעבירים למשלחת.</>}
                  {p.bitUrl ? (
                    <a href={p.bitUrl} target="_blank" rel="noreferrer" className="mt-2.5 block bg-[var(--ink)] text-white py-3 text-center text-[14px] font-bold">
                      לתשלום בביט ←
                    </a>
                  ) : (
                    <CopyBox
                      label={phoneLocal}
                      ltr
                      done={copied === "phone"}
                      onCopy={() => copy("phone", phoneLocal.replace(/\D/g, ""))}
                      testid="parent-copy-phone"
                    />
                  )}
                </>
              )}
            </div>
          </details>

          {/* ── שילמנו ── */}
          <div className="mt-6 border-t-[1.5px] border-[var(--ink)] pt-4" data-testid="parent-claim">
            <div className="text-[16px] font-black">שילמתם?</div>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-1">
              לוחצים כאן, ואנחנו בודקים שהכסף הגיע ופותחים את הדוכן.
            </p>
            <div className="flex gap-1.5 mt-3" role="radiogroup" aria-label="איך שילמתם">
              {(PAY_BIT_FIXED ? (["bit", "paybox"] as const) : (["paybox", "bit"] as const)).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={method === m}
                  onClick={() => setMethod(m)}
                  className={`flex-1 min-h-11 border-[1.5px] text-[14px] font-bold ${method === m ? "bg-[var(--ink)] text-white border-[var(--ink)]" : "border-[var(--line)]"}`}
                >
                  {m === "bit" ? "בביט" : "בפייבוקס"}
                </button>
              ))}
            </div>
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value.slice(0, 60))}
              placeholder="על שם מי התשלום? (לא חובה)"
              aria-label="על שם מי התשלום"
              className="mt-2 w-full border border-[var(--line)] px-3.5 py-3 text-[16px]"
              data-testid="parent-ref"
            />
            {err && <p role="alert" className="text-[13px] text-[var(--danger)] mt-2">{err}</p>}
            <button
              onClick={claim}
              disabled={busy}
              className="mt-2 w-full bg-[var(--ink)] text-white py-4 text-[16px] font-bold disabled:opacity-50"
              data-testid="parent-paid"
            >
              {busy ? "רגע…" : "שילמנו ✓"}
            </button>
            <p className="text-[12px] text-[var(--muted)] mt-2 leading-relaxed">
              בלחיצה אתם גם מאשרים את פתיחת הדוכן. דוכן פתוח נמצא כשמחפשים את השם שלו ב-duchan.app, ואפשר לכבות את זה.
            </p>
          </div>
        </section>
      )}

      {/* ── שאלות ── */}
      <section className="mt-9 mb-6 text-center">
        <p className="text-[13.5px] text-[var(--muted)]">יש שאלה? אנחנו כאן</p>
        {/* לפני התשלום כפתור בולט; אחרי שהחליטו, קישור שקט שלא מתחרה בבאנר */}
        <a
          href={wa(`היי! יש לי שאלה על הדוכן "${p.name}"`)}
          className={state === "open"
            ? "mt-2 inline-block bg-[var(--whatsapp)] text-white px-5 py-3 text-[14px] font-bold"
            : "mt-1 inline-flex min-h-11 items-center text-[14px] font-bold underline"}
        >
          לכתוב לנו בוואטסאפ
        </a>
        <p className="text-[12.5px] text-[var(--muted)] mt-2" dir="ltr">{phoneLocal}</p>
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[var(--canvas)]">
      <div className="w-full max-w-md mx-auto px-gutter pt-6 pb-10">{children}</div>
    </main>
  );
}

function Row({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <div className="flex gap-3 items-start py-3 border-b border-[var(--line)] last:border-b-0">
      <span className="w-10 h-10 shrink-0 grid place-items-center bg-[var(--canvas)]">
        <Icon name={icon} size={24} tone="var(--lavender)" />
      </span>
      <div className="min-w-0">
        <div className="text-[14.5px] font-bold leading-snug">{title}</div>
        <div className="text-[13px] text-[var(--muted)] leading-relaxed mt-0.5">{body}</div>
      </div>
    </div>
  );
}

function Check({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5 items-start text-[14px] leading-relaxed">
      <span className="w-5 h-5 mt-0.5 shrink-0 grid place-items-center bg-[var(--ok-bg)] text-[var(--ok-ink)] text-[12px] font-bold" aria-hidden>✓</span>
      <span>{children}</span>
    </li>
  );
}

function Step({ n, title, children, last = false }: { n: number; title: string; children?: React.ReactNode; last?: boolean }) {
  return (
    <li className={`flex gap-3 py-4 px-1 ${last ? "" : "border-b border-[var(--line)]"}`}>
      <span className="w-7 h-7 shrink-0 grid place-items-center bg-[var(--ink)] text-white text-[14px] font-bold" aria-hidden>{n}</span>
      <div className="flex-1 min-w-0">
        <div className="text-[14.5px] font-bold leading-snug">{title}</div>
        {children}
      </div>
    </li>
  );
}

function CopyBox({ label, onCopy, done, ltr = false, testid }: { label: string; onCopy: () => void; done: boolean; ltr?: boolean; testid: string }) {
  return (
    <div className="mt-2 flex items-stretch border-[1.5px] border-[var(--ink)]">
      <span className="flex-1 min-w-0 px-3 py-2.5 text-[16px] font-bold truncate" dir={ltr ? "ltr" : undefined} style={ltr ? { textAlign: "right" } : undefined}>
        {label}
      </span>
      <button
        onClick={onCopy}
        className={`shrink-0 flex items-center gap-1.5 px-3.5 text-[13.5px] font-bold ${done ? "bg-[var(--ok-bg)] text-[var(--ok-ink)]" : "bg-[var(--ink)] text-white"}`}
        data-testid={testid}
      >
        <Icon name={done ? "check" : "copy"} size={16} tone="none" />
        {done ? "הועתק!" : "העתקה"}
      </button>
    </div>
  );
}
