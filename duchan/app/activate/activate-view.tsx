"use client";

import { useCallback, useEffect, useState } from "react";
import LoadFailed from "@/app/load-failed";
import { LOAD_AGAIN } from "@/lib/load-failed";
import { markParentSent } from "@/app/dashboard/parent-nudge";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useStore } from "../dashboard/use-store";
import HelpButton from "../help-button";
import LegalLinks from "../legal-links";
import Icon from "../icons";
import { storePath } from "@/lib/short-link";
import HomeStall from "../home-stall";
import ExplainerVideo from "../explainer-video";
import { BIT_REQUEST, PAY_BIT_FIXED, TEAM_FUND } from "@/lib/pricing";
import PaymentWait from "./payment-wait";
import ClosedStall from "./closed-stall";
import VerifyNumber from "./verify-number";
import { WhenOpenSteps } from "../when-open";

// הפלואו: בונים בחינם → רוצים לשתף → כאן מסבירים כמה ולמה → משלמים בביט/פייבוקס
// → מצהירים "שילמנו" → המנהלת מאשרת → החנות באוויר והלינק ניתן לשיתוף.
//
// שלוש הערות שמסבירות למה זה בנוי ככה:
// 1. הילד/ה לא משלם/ת — ההורה משלם. לכן יש כפתור ייעודי שמעביר את ההסבר להורה.
// 2. אין סליקה, ולכן אין מסך "מעבד תשלום". יש הצהרה ואישור ידני, וזה נאמר בגלוי.
// 3. ההצהרה לא מפעילה את החנות. ההפעלה נעשית בשרת בלבד (טריגר במיגרציה 0008).

interface Props {
  price: number;
  fullPrice: number;
  isLaunch: boolean;
  /** "מבצע חד-פעמי" או "מחיר השקה · עד …" — מ-lib/pricing */
  dealLabel: string;
  bitUrl: string;
  payboxUrl: string;
  ownerWhatsapp: string;
}

const METHODS = [
  { key: "bit", label: "ביט" },
  { key: "paybox", label: "פייבוקס" },
  { key: "other", label: "דרך אחרת" },
];

export default function ActivateView({ price, bitUrl, payboxUrl, ownerWhatsapp }: Props) {
  const { store, setStore, loading, failed, role } = useStore();
  const retryLoad = useCallback(() => void window.dispatchEvent(new Event(LOAD_AGAIN)), []);
  // שלב ההורה (תשלום ואישור) סגור עד שלוחצים — לילדה יש מסך קצר ואחד.
  const [method, setMethod] = useState<string>("bit");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [consent, setConsent] = useState<boolean | null>(null);
  /** המספר שצריך לאמת לפני הפתיחה, או null כשהוא כבר אומת (0086) */
  const [toVerify, setToVerify] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/auth/pin", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setToVerify(d && d.verified === false ? d.phone : null))
      .catch(() => {});
  }, []);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const storeUrl = store ? `${origin}${storePath(store.slug)}` : "";
  const priceUrl = `${origin}/price`;

  const waOwner = (text: string) =>
    ownerWhatsapp
      ? `https://wa.me/${ownerWhatsapp}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

  // מסומן = מה שבמסך אם נגעו בו, אחרת מה שכבר שמור בחנות
  const consentOn = consent ?? !!store?.parent_consent_at;

  /* הלינק האישי להורה (/parent/…): הסבר, תשלום בביט צעד אחר צעד, וכפתור
     "שילמנו" שההורה לוחץ בעצמו. מרינה, 11.2026: "הבעיה שילדים נתקעים עליה
     זה העברה של הכסף בביט". בלי הלינק (שגיאה) — נשאר הלינק לדף המחיר. */
  const [parentUrl, setParentUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!store?.id || store.activated_at) return;
    fetch(`/api/stores/parent-link?storeId=${store.id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.path && setParentUrl(`${window.location.origin}${d.path}`))
      .catch(() => {});
  }, [store?.id, store?.activated_at]);

  /**
   * מחכים לאישור: בודקים כל 15 שניות אם סימנו ששילמו (גם ההורה, מהדף שלו)
   * ואם אישרנו. כך המסך מתחלף לבד, בלי לרענן: מ"איך משלמים" ל"התשלום
   * בבדיקה" כשההורה לוחץ "שילמנו", ומשם ל"הדוכן שלכם באוויר".
   */
  useEffect(() => {
    if (!store?.id || store.activated_at) return;
    const id = store.id;
    const check = () => {
      if (document.hidden) return;
      supabaseBrowser()
        .from("stores")
        .select("payment_claimed_at, payment_method, payment_amount, payment_ref, parent_consent_at, activated_at")
        .eq("id", id)
        .maybeSingle()
        .then(({ data }) => {
          if (!data) return;
          setStore((cur) => {
            if (!cur || cur.id !== id) return cur;
            const changed = (Object.keys(data) as (keyof typeof data)[]).some((k) => cur[k] !== data[k]);
            return changed ? { ...cur, ...data } : cur;
          });
        });
    };
    const t = setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [store?.id, store?.activated_at, setStore]);

  /**
   * ההצהרה נשמרת בשרת ברגע הסימון, ולא רק כשמצהירים על תשלום.
   *
   * ההורה משלם בביט מחוץ למערכת, ואז הילד/ה מצהיר/ה. אם האישור היה נשמר רק
   * בהצהרה, כל מסלול שבו היא סוגרת את הדף באמצע היה מגיע אליי לחמ"ל בלי
   * שום סימן שההורים בכלל יודעים.
   */
  async function toggleConsent(on: boolean) {
    if (!store) return;
    setConsent(on);
    setErr("");
    const supa = supabaseBrowser();
    const { error } = await supa.rpc("set_parent_consent", { p_store: store.id, p_consent: on });
    if (error) {
      setConsent(!on);
      setErr("לא הצלחנו לשמור את האישור. אפשר לסמן שוב.");
      return;
    }
    setStore({ ...store, parent_consent_at: on ? new Date().toISOString() : null });
  }

  async function declarePaid() {
    if (!store) return;
    if (!consentOn) {
      setErr("קודם צריך לסמן שההורים יודעים ומאשרים.");
      return;
    }
    setBusy(true);
    setErr("");
    const supa = supabaseBrowser();
    const { error } = await supa.rpc("claim_store_payment", {
      p_store: store.id,
      p_method: method,
      p_ref: ref.trim() || null,
    });
    setBusy(false);
    if (error) {
      setErr("משהו השתבש. אפשר לנסות שוב, או לכתוב לנו בוואטסאפ.");
      return;
    }
    setStore({ ...store, payment_claimed_at: new Date().toISOString(), payment_method: method, payment_ref: ref.trim() || null });
    // לא חוסמים על זה — אם הטלגרם לא מוגדר או נכשל, ההצהרה עצמה כבר הצליחה
    fetch("/api/stores/notify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: store.id }),
    }).catch(() => {});
  }

  if (failed) return <Shell><LoadFailed onRetry={retryLoad} /></Shell>;

  if (loading) return <Shell><p className="text-sm text-[var(--muted)]">רגע…</p></Shell>;

  if (!store)
    return (
      <Shell>
        <p className="text-sm text-[var(--muted)] leading-relaxed text-center">
          עוד אין לכם דוכן.
          <br />
          <a href="/onboarding" className="underline text-[var(--ink)]">לפתוח דוכן ←</a>
        </p>
      </Shell>
    );

  /* ── החנות כבר פעילה ── */
  if (store.activated_at)
    return (
      <Shell>
        <div className="text-center flex flex-col gap-4">
          {/* הדוכן עצמו, עם השם על השלט, וקונפטי פעם אחת (מרינה, 11.2026:
              "עיצוב מגניב יותר לאייקון של הדוכן שלך באוויר") */}
          <HomeStall name={store.display_name} celebrate className="w-full max-w-[340px] mx-auto block -mt-4" />
          <h1 data-testid="store-live" className="text-[24px] font-black -mt-1">הדוכן שלכם פתוח!</h1>
          <WhenOpenSteps title="מה עכשיו?" className="max-w-xs mx-auto w-full" />
          <div className="bg-white border border-[var(--line)] px-4 py-3 text-[13px] font-mono" dir="ltr">
            {storeUrl.replace(/^https?:\/\//, "")}
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`רוצים לראות את הדוכן שלי? ${storeUrl}`)}`}
            className="bg-[var(--whatsapp)] text-white py-3 text-sm font-bold"
          >
            שיתוף בוואטסאפ
          </a>
          <button
            onClick={() => {
              navigator.clipboard.writeText(storeUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="border-[1.5px] border-[var(--ink)] bg-white py-3 text-sm font-bold"
          >
            {copied ? "הועתק ✓" : "העתקת הלינק"}
          </button>
          <a href="/dashboard" className="text-sm text-[var(--muted)] underline">
            לניהול הדוכן ←
          </a>
        </div>
      </Shell>
    );

  /* ── שותף/ה (0057): את התשלום ואישור ההורים עושה ראש הדוכן ── */
  if (role === "partner" && !store.activated_at)
    return (
      <Shell>
        <div className="text-center flex flex-col gap-4" data-testid="activate-partner">
          
          <h1 className="text-xl font-bold">את פתיחת הדוכן עושה ראש הדוכן</h1>
          <p className="text-[13.5px] text-[var(--muted)] leading-relaxed">
            {store.payment_claimed_at
              ? "כבר סומן ששילמו. עכשיו אנחנו בודקים שהכסף הגיע, ואז הדוכן נפתח להזמנות."
              : "התשלום ואישור ההורים נעשים מהטלפון של ראש הדוכן. בינתיים אפשר להוסיף מוצרים ולעצב."}
          </p>
          <a href="/dashboard/products" className="bg-[var(--ink)] text-white py-3 text-sm font-bold">
            להוספת מוצרים
          </a>
        </div>
      </Shell>
    );

  /* ── הצהרנו ששילמנו, מחכים לאישור ──
     "קיבלנו, בודקים" לבד לא אמר מה קיבלנו ומה קורה עכשיו — לקוחה לא ידעה אם
     בכלל שילמה. אז זה מסלול של שלושה שלבים, עם מה שסומן (סכום, איך, מתי),
     מה קורה עכשיו (אנחנו בודקים, לא צריך לעשות כלום), ומה יקרה אחר כך. */
  const needNumber = !store.contact_phone || !!toVerify;
  const numberDone = (phone: string) => { setToVerify(null); setStore((cur) => (cur ? { ...cur, contact_phone: phone } : cur)); };
  if (store.payment_claimed_at) {
    const methodLabel = METHODS.find((m) => m.key === store.payment_method)?.label ?? "דרך אחרת";
    const when = new Date(store.payment_claimed_at).toLocaleString("he-IL", {
      day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit",
    });
    const amount = store.payment_amount ?? price;
    return (
      <Shell>
        {/* לואדר כיפי במקום שלושה שלבים יבשים (מרינה, 17.12.2026). המסך בודק
            לבד אם אישרנו ומתחלף ל"הדוכן שלכם באוויר" (ראו הבדיקה התקופתית למעלה). */}
        <div className="text-center">
          <h1 data-testid="payment-pending" className="text-[22px] font-black leading-snug">
            הדוכן עדיין סגור
          </h1>
          <p className="text-[14px] text-[var(--muted)] leading-relaxed mt-1">
            סימנתם ששילמתם, ועכשיו בודקים שהכסף הגיע. כשהוא מגיע, הדוכן נפתח להזמנות.
          </p>
        </div>
        <div className="mt-5">
          <PaymentWait name={store.display_name} />
        </div>

        {needNumber && (
          <section className="mt-6 pt-4 border-t border-[var(--line)]" data-testid="step-verify">
            <VerifyNumber storeId={store.id} phone={toVerify} onDone={numberDone} />
          </section>
        )}

        <div className="mt-6 bg-white border border-[var(--line)] p-4" data-testid="payment-steps">
          <div className="text-[14px] font-bold">{needNumber ? "ואז מחכים" : "לא צריך לעשות כלום"}</div>
          <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-0.5">
            לרוב זה לוקח כמה שעות. כשנאשר, המסך הזה יתחלף לבד. לא צריך לשלם שוב.
          </p>
          <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-2 pt-2 border-t border-[var(--line)]" data-testid="payment-claim-details">
            סימנתם: ₪{amount} ב{methodLabel} · {when}
            {store.payment_ref ? <> · שם המשלם: {store.payment_ref}</> : null}
          </p>
        </div>

        {/* מי שסימן בטעות, או לא בטוח שההורה באמת שלח — הדרכים לשלם נמצאות כאן */}
        <details className="mt-4 bg-white border border-[var(--line)]" data-testid="not-paid-yet">
          <summary className="min-h-12 px-4 flex items-center text-[13.5px] font-bold cursor-pointer">
            התשלום עוד לא נשלח?
          </summary>
          <div className="px-4 pb-4 text-[12.5px] text-[var(--muted)] leading-relaxed">
            <p>
              התשלום הוא ₪{amount}, פעם אחת. בהערה לתשלום כותבים את שם הדוכן: <b className="text-[var(--ink)]">{store.display_name}</b>.
              אחרי ששולחים, לא צריך לסמן שוב. אנחנו נראה את התשלום.
            </p>
            <div className="flex flex-col gap-2 mt-3">
              {payboxUrl && (
                <a href={payboxUrl} target="_blank" rel="noreferrer" className={payBtn}>
                  לתשלום בפייבוקס ←
                </a>
              )}
              {bitUrl && (
                <a href={bitUrl} target="_blank" rel="noreferrer" className={payBtn}>
                  לתשלום ₪{amount} בביט ←
                </a>
              )}
            </div>
          </div>
        </details>

        {/* mb-20: שכפתור ה"עזרה?" הצף לא יכסה את הקישור האחרון */}
        <div className="mt-6 mb-20 flex flex-col gap-3">
          <a href="/dashboard/products" className="bg-[var(--ink)] text-white py-3 text-center text-sm font-bold">
            בינתיים אפשר להוסיף עוד מוצרים
          </a>
          {/* אחרי יום שלם בלי אישור — כפתור ברור ולא קישור קטן. ההמתנה היא
              עלינו, וצריך להגיד את זה (11.2026: היו כאן דוכנים שחיכו חודשיים) */}
          {store.payment_claimed_at && Date.now() - new Date(store.payment_claimed_at).getTime() > 24 * 3600_000 ? (
            <a
              href={waOwner(`היי! שילמנו על הדוכן "${store.display_name}" (${store.slug}) ועדיין מחכים לאישור. אפשר לבדוק?`)}
              className="border-[1.5px] border-[var(--ink)] py-3 px-4 text-center text-[13.5px] font-bold"
              data-testid="ask-marina"
            >
              עבר יותר מיום ועוד לא אישרנו? זה עלינו — לכתוב לנו בוואטסאפ
            </a>
          ) : (
            <a
              href={waOwner(`היי! שילמנו על הדוכן "${store.display_name}" (${store.slug}). אפשר לבדוק?`)}
              className="text-center text-[13px] text-[var(--muted)] underline py-2"
              data-testid="ask-marina"
            >
              עברו יותר מכמה שעות? לכתוב לנו בוואטסאפ
            </a>
          )}
        </div>
      </Shell>
    );
  }

  /* ── המסך המרכזי ──
     מרינה, 10.2026: "המסכים עמוסים מאוד, לא ברורים". היה כאן דף של 3,200
     פיקסלים: שישה כרטיסי "מה מקבלים", מחשבון, אישור הורה, שלוש דרכי תשלום
     והצהרה — הכל לילדה בת עשר. עכשיו: שלב אחד לילדה (מה המחיר ומה עושים,
     כפתור אחד), ושלב להורה (אישור ותשלום) שנפתח בלחיצה. */
  const parentShareText =
    `היי! בניתי דוכן באינטרנט: "${store.display_name}" 🙂\n` +
    `אני רוצה לפתוח אותו כדי למכור דברים לחברים ולמשפחה.\n\n` +
    `כדי לפתוח אותו צריך תשלום אחד של ₪${price}` +
    (TEAM_FUND.active ? `, וכל הכסף עובר כתרומה ל${TEAM_FUND.short}` : "") +
    `. בלי מנוי ובלי עמלות, והכסף מהמכירות נשאר אצלי.\n\n` +
    /* הלינק לביט ישר בהודעה: ההורה משלם בלחיצה, בלי לחפש. ואחר כך "שילמנו"
       בדף ההורה, שמסמן לנו לבדוק (מרינה, 17.12.2026) */
    (PAY_BIT_FIXED && bitUrl
      ? `לתשלום ₪${price} בביט (הסכום כבר בפנים, רק מאשרים. הבקשה היא מ${BIT_REQUEST.requester}, שמנהלת את דוכן):\n${bitUrl}\n\n` +
        `אחרי התשלום, לוחצים "שילמנו" כאן, ושם גם כל ההסבר:\n${parentUrl ?? priceUrl}`
      : `כל ההסבר, ואיך משלמים בביט בשלושה צעדים:\n${parentUrl ?? priceUrl}`);

  /* ── הדוכן סגור: איך פותחים ──
     מרינה, 17.12.2026: "זה עוד יותר לא ברור... לא הגיוני וחסר פלואו. צריך
     איזור של ההורים מסכימים שיש לי דוכן, ואיך פותחים את הדוכן? כרגע הוא
     סגור (ולעשות כמו כיסוי על הדוכן סגור בגדול עד שמשלמים)".
     לכן: הדוכן מכוסה ב"סגור", ומתחתיו שני צעדים בסדר שבו הם קורים.
     1. ההורים מסכימים: מסמנים כאן, או שולחים להם לינק ומשם הם עושים הכול.
     2. פותחים את הדוכן: ₪X בביט, ואז "שילמנו". נפתח רק אחרי צעד 1.
     מה שירד: המחיר הגדול, "מה נפתח לכם", "תוך כמה מכירות זה חוזר", פרטי
     המשלחת וההערה להעתקה. ההסבר המלא נמצא בלינק להורים. */
  return (
    <Shell>
      <div className="text-center">
        <ClosedStall name={store.display_name} className="w-full max-w-[300px] mx-auto -mt-4 mb-2" />
        <h1 className="text-[26px] font-black leading-tight" data-testid="stall-closed">הדוכן שלכם סגור</h1>
        <p className="text-[14.5px] text-[var(--muted)] mt-1.5 leading-relaxed">
          כדי שיוכלו להזמין ממנו, פותחים אותו יחד עם ההורים.
        </p>
      </div>

      {/* צעד 1: בחירה אחת מתוך שתיים, בשני כפתורים. מרינה, 17.12.2026: "יש
          בעיה עם 1, שזה גדול ולא ברור" (תיבת סימון, קו, הסבר וכפתור ירוק,
          הכול יחד). אחרי שההורים מסכימים הצעד מצטמצם לשורה אחת עם ✓. */}
      {consentOn ? (
        <section className="mt-6 pt-3 pb-3 border-y border-[var(--line)] flex items-center justify-between gap-3" data-testid="step-consent">
          <StepTitle n={1} done>ההורים מסכימים</StepTitle>
          <button onClick={() => toggleConsent(false)} className="text-[12.5px] underline text-[var(--muted)] min-h-10" data-testid="consent-undo">
            ביטול
          </button>
        </section>
      ) : (
        <section className="mt-6 pt-4 pb-5 border-t border-[var(--line)]" data-testid="step-consent">
          <StepTitle n={1}>ההורים מסכימים שיש לי דוכן</StepTitle>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              onClick={() => toggleConsent(true)}
              aria-label="אישור הורים"
              data-testid="consent-here"
              className="min-h-[76px] border-[1.5px] border-[var(--ink)] bg-white px-2 py-2.5 text-center"
            >
              <span className="block text-[14px] font-bold leading-snug">ההורים לידי</span>
              <span className="block text-[12px] text-[var(--muted)] mt-0.5 leading-snug">ההורים שלי יודעים ומאשרים ✓</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(parentShareText)}`}
              onClick={() => markParentSent(store.id)}
              data-testid="send-parent"
              className="min-h-[76px] bg-[var(--whatsapp)] text-white px-2 py-2.5 text-center flex flex-col justify-center"
            >
              <span className="block text-[14px] font-bold leading-snug">לשלוח להורים</span>
              <span className="block text-[12px] opacity-90 mt-0.5 leading-snug">הם מאשרים ומשלמים מהלינק</span>
            </a>
          </div>
        </section>
      )}

      {/* צעד 2, רק למי שעוד אין מספר: מוסיפים אותו כשההורים כבר לידם */}
      {needNumber && (
        <section className="pt-4 pb-4 border-t border-[var(--line)]" data-testid="step-verify">
          <StepTitle n={2} muted={!consentOn}>לאיזה מספר יישלחו ההזמנות?</StepTitle>
          {consentOn && <div className="mt-2"><VerifyNumber bare storeId={store.id} phone={toVerify} onDone={numberDone} /></div>}
        </section>
      )}

      <section
        className="pt-4 pb-2 border-t border-[var(--line)]"
        data-testid="parent-stage"
      >
        <StepTitle n={needNumber ? 3 : 2} muted={!consentOn || needNumber}>
          פותחים את הדוכן: <span data-testid="activation-price">₪{price}</span>, פעם אחת
        </StepTitle>
        {TEAM_FUND.active && (
          <p className="text-[13px] text-[var(--muted)] mt-1" data-testid="activation-donation">כל הכסף הולך לתרומה.</p>
        )}
        {!consentOn || needNumber ? (
          <p className="text-[13px] text-[var(--muted)] mt-2">{consentOn ? "אחרי שמוסיפים מספר." : "אחרי שההורים מסכימים."}</p>
        ) : (
          <>
            <a
              href={bitUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setMethod("bit")}
              className={`${payBtn} mt-3`}
              data-testid="pay-bit"
            >
              ההורים משלמים בביט ←
            </a>
            <p className="text-[12.5px] text-[var(--muted)] mt-1.5">
              {PAY_BIT_FIXED ? "הסכום כבר מוכן בביט, רק מאשרים." : `בביט מקלידים ₪${price}.`}
              {payboxUrl && (
                <>
                  {" "}
                  <a
                    href={payboxUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMethod("paybox")}
                    className="underline text-[var(--ink)]"
                    data-testid="pay-paybox"
                  >
                    אין ביט? בפייבוקס
                  </a>
                </>
              )}
            </p>

            <div className="mt-4 pt-3 border-t border-[var(--line)]">
              {/* מרינה, 17.12.2026: "צריך להסביר שאחרי התשלום בביט/פייבוקס הדוכן
                  נפתח רק אחרי קבלת הכסף". "שילמנו" לא פותח את הדוכן: הוא אומר
                  לנו לבדוק, ואנחנו פותחים כשהכסף הגיע. */}
              <div className="text-[14px] font-bold">שילמו? לוחצים &quot;שילמנו&quot;</div>
              <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-0.5" data-testid="opens-after-money">
                הדוכן נפתח רק אחרי שהכסף מגיע אלינו. אנחנו בודקים, לרוב תוך כמה שעות.
              </p>
              <input
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                data-testid="payment-ref"
                placeholder="מי שילם? (לא חובה)"
                aria-label="מי שילם"
                maxLength={60}
                className="mt-2 w-full border border-[var(--line)] px-3.5 py-3 text-[16px]"
              />
              {err && <p role="alert" className="text-[12.5px] text-[var(--danger)] mt-2">{err}</p>}
              <button
                data-testid="declare-paid"
                onClick={declarePaid}
                disabled={busy}
                className="mt-2 w-full bg-[var(--ink)] text-white py-3.5 text-[15px] font-bold disabled:opacity-40"
              >
                {busy ? "רגע…" : "שילמנו ✓"}
              </button>
            </div>
          </>
        )}
      </section>

      <ExplainerVideo which="open" compact className="mt-5" />

      <a
        href={waOwner(`היי! רוצה להפעיל את הדוכן "${store.display_name}" (${store.slug}). איך משלמים?`)}
        className="mt-2 block text-center text-[13px] text-[var(--muted)] underline py-2"
      >
        יש שאלה? לכתוב לנו בוואטסאפ
      </a>

      <div className="text-center mt-8 mb-6">
        <a href="/dashboard" className="text-[14px] text-[var(--muted)] underline">
          לא עכשיו, חזרה לדוכן
        </a>
        <p className="text-[12px] text-[var(--faint)] mt-3">כל מה שבניתם נשמר.</p>
      </div>
    </Shell>
  );
}

function StepTitle({ n, done = false, muted = false, children }: { n: number; done?: boolean; muted?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`w-7 h-7 shrink-0 flex items-center justify-center text-[13px] font-bold ${done ? "bg-[var(--ok-bg)] text-[var(--ok-ink)]" : muted ? "border border-[var(--line)] text-[var(--faint)]" : "bg-[var(--ink)] text-white"}`}
        aria-hidden
      >
        {done ? "✓" : n}
      </span>
      <span className={`text-[16px] font-bold ${muted ? "text-[var(--muted)]" : ""}`}>{children}</span>
    </div>
  );
}

const payBtn =
  "bg-[var(--ink)] text-white  py-3.5 text-[14px] font-bold text-center block";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <HelpButton context="הפעלת הדוכן" />
      <div className="w-full max-w-md mx-auto px-gutter pt-10 pb-4">{children}</div>
      <LegalLinks />
    </main>
  );
}
