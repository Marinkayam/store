"use client";

import { useEffect, useRef, useState } from "react";
import { displayPhone } from "@/lib/phone";
import CloseX from "@/app/close-x";
import PinBoxes from "@/app/pin-boxes";
import { PIN_DEVICE_KEY } from "@/lib/pin-client";

/**
 * אימות טלפון בשני מסכים קטנים: מספר → קוד.
 *
 * זה הרכיב היחיד שמאמת מספר, והוא משמש גם בהרשמה וגם בכניסה — כי מבחינת
 * הילד/ה זו אותה פעולה בדיוק. אין לו/לה מושג אם יש כבר חשבון, ואין סיבה
 * שהיא תצטרך לדעת.
 */
/** אחרי כמה שניות בלי קוד מופיע כפתור "לא קיבלתי קוד" */
const HELP_AFTER = 120;

/** מספר נייד ישראלי: 05XXXXXXXX (10 ספרות), או עם קידומת 972 */
function phoneDigits(raw: string) {
  const d = raw.replace(/\D/g, "");
  return d.startsWith("972") ? "0" + d.slice(3) : d;
}
export function phoneReady(raw: string) {
  const d = phoneDigits(raw);
  return d.startsWith("05") ? d.length === 10 : d.length >= 9;
}
/** תוך כדי הקלדה: "חסרה עוד ספרה אחת" / "יש ספרה אחת יותר מדי" */
export function phoneHint(raw: string): string | null {
  const d = phoneDigits(raw);
  if (!d.startsWith("05") || d.length < 7) return null;
  if (d.length < 10) return d.length === 9 ? "חסרה עוד ספרה אחת" : `חסרות עוד ${10 - d.length} ספרות`;
  if (d.length > 10) return d.length === 11 ? "יש ספרה אחת יותר מדי" : `יש ${d.length - 10} ספרות יותר מדי`;
  return null;
}

export default function PhoneVerify({
  title,
  subtitle,
  cta,
  onVerified,
  allowPin = false,
  initialPhone,
  fixed = false,
  attach,
}: {
  title: string;
  subtitle: string;
  cta: string;
  onVerified: (r: { isNew: boolean; hasStore: boolean; phone: string; invite?: string; offerPin?: boolean }) => void | Promise<void>;
  /** מסך הכניסה: אפשר גם עם קוד סודי בן 4 ספרות, בלי סמס (0081) */
  allowPin?: boolean;
  /** מספר שכבר הוקלד במסך הקודם */
  initialPhone?: string;
  /** המספר של החשבון, שמאמתים אותו: רואים אותו ואי אפשר לשנות (0086) */
  fixed?: boolean;
  /** מוסיפים את המספר לדוכן שאין לו, במקום להיכנס איתו */
  attach?: { storeId: string; token?: string };
}) {
  const [step, setStep] = useState<"phone" | "code" | "pin">("phone");
  const [pin, setPin] = useState("");
  /** במכשיר הזה כבר בחרו או השתמשו בקוד סודי — אז הוא הכפתור הראשי */
  const [pinFirst, setPinFirst] = useState(false);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [showFindHelp, setShowFindHelp] = useState(false);
  /* מתי נשלח הקוד — אחרי HELP_AFTER שניות מופיע "לא קיבלתי קוד". לפי שעון
     ולא לפי ספירת טיקים: כשעוברים לאפליקציית ההודעות לחפש את הקוד, הדפדפן
     מאט טיימרים ברקע, וספירה הייתה נתקעת. */
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const waited = sentAt ? (now - sentAt) / 1000 : 0;
  const [help, setHelp] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const codeRef = useRef<HTMLInputElement>(null);
  const [codeFocus, setCodeFocus] = useState(false);
  /** כל הקוד מסומן (אחרי קוד שגוי) — הקופסאות נצבעות, וספרה חדשה מחליפה הכל */
  const [codeAll, setCodeAll] = useState(false);
  /** הקוד האחרון שנשלח לבדיקה — כדי לא לשלוח את אותו קוד שגוי שוב ושוב */
  const triedRef = useRef("");
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* המספר האחרון שאומת *במכשיר הזה*, כדי שלא יצטרכו להקליד אותו שוב
     בכל כניסה. הוא נשמר מקומית בלבד ולעולם לא נשלח לשום מקום — אנחנו
     כבר יודעים אותו, זה בדיוק המספר שאליו נשלח הקוד. */
  useEffect(() => {
    try {
      const last = localStorage.getItem("duchan-last-phone");
      if (last && !initialPhone && !attach) setPhone(last);
      setPinFirst(allowPin && localStorage.getItem(PIN_DEVICE_KEY) === "1");
    } catch {
      /* דפדפן שחוסם אחסון מקומי — פשוט לא ממלאים מראש */
    }
  }, [allowPin, initialPhone, !!attach]); // eslint-disable-line react-hooks/exhaustive-deps

  // ספירה לאחור לכפתור "לא קיבלתי" — בלי זה היא לוחצת שוב ושוב ומקבלת שגיאה
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (step !== "code") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);

  /* "לא קיבלתי קוד" — מגיע לחמ"ל כפוש, ומשם שולחים קישור כניסה בוואטסאפ */
  async function askHelp() {
    setHelp("busy");
    try {
      const res = await fetch("/api/auth/sms/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      setHelp(res.ok ? "sent" : "error");
    } catch {
      setHelp("error");
    }
  }

  async function sendCode() {
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/sms/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "לא הצלחנו לשלוח קוד. בודקים שהמספר נכון ומנסים שוב.");
        return;
      }
      setStep("code");
      setCode("");
      triedRef.current = "";
      setCooldown(60);
      setSentAt(Date.now());
      setNow(Date.now());
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/sms/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: value, attach }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "הקוד לא נכון. אפשר להקליד אותו שוב.");
        /* לא מרוקנים את השדה מהקוד. במקלדות של אנדרואיד (סמסונג במיוחד)
           המקלדת זוכרת את הספרות שהקלידה ומחזירה אותן בהקשה הבאה — השדה
           התמלא שוב לשש ספרות, נשלח לבד, ושוב "לא נכון", עד חסימה (ביומן:
           חמישה ניסיונות ב-17 שניות). במקום: מסמנים את הקוד, וההקלדה הבאה
           מחליפה אותו. */
        requestAnimationFrame(() => codeRef.current?.select());
        return;
      }
      /* נשמר רק אחרי אימות מוצלח: מספר שהוקלד בטעות לא נדבק למכשיר */
      try { localStorage.setItem("duchan-last-phone", phone); } catch { /* אין אחסון */ }
      await onVerified(data);
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  async function enterWithPin(value: string) {
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/pin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, pin: value }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setErr(data?.error ?? "לא הצלחנו להיכנס. אפשר לנסות שוב.");
        setPin("");
        return;
      }
      try {
        localStorage.setItem("duchan-last-phone", phone);
        localStorage.setItem(PIN_DEVICE_KEY, "1");
      } catch { /* אין אחסון */ }
      await onVerified(data);
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  const openPin = () => { setErr(""); setPin(""); setStep("pin"); };

  if (step === "pin") {
    return (
      <div className="w-full flex flex-col gap-3" data-testid="pin-login">
        <h1 className="t-title text-center">הקוד הסודי שלכם</h1>
        <p className="t-sub text-center">
          4 הספרות שבחרתם, למספר <bdi>{displayPhone(phone.replace(/\D/g, "").replace(/^0/, "972"))}</bdi>
        </p>
        <PinBoxes
          value={pin}
          hide
          err={!!err}
          label="קוד סודי"
          onChange={(v) => {
            setPin(v);
            if (err) setErr("");
            if (v.length === 4 && v !== pin) enterWithPin(v);
          }}
        />
        {err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>}
        {busy && <p className="t-small text-[var(--muted)] text-center">רגע…</p>}
        <button type="button" onClick={sendCode} disabled={busy} className="t-small text-[var(--muted)] underline min-h-11" data-testid="pin-forgot">
          שכחתי. לשלוח לי קוד בהודעה
        </button>
        <button type="button" onClick={() => { setErr(""); setStep("phone"); }} className="t-small text-[var(--muted)] underline">
          המספר לא נכון? לשנות
        </button>
      </div>
    );
  }

  if (step === "phone") {
    return (
      <>
      <div className="w-full flex flex-col gap-3">
        {title && <h1 className="t-title text-center">{title}</h1>}
        <p className="t-sub text-center">{subtitle}</p>
        {fixed ? (
          <p className="text-[22px] font-bold text-center tabular-nums py-1" dir="ltr" data-testid="fixed-phone">{displayPhone(phone.replace(/\D/g, "").replace(/^0/, "972"))}</p>
        ) : (
          <>
        <label htmlFor="pv-phone" className="t-small font-medium -mb-1.5">מספר הטלפון</label>
        <input
          id="pv-phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="050-123-4567"
          aria-label="מספר טלפון"
          className="field w-full px-4 py-4 text-center t-body tracking-wide"
          onKeyDown={(e) => e.key === "Enter" && phoneReady(phone) && (pinFirst ? openPin() : sendCode())}
        />
          </>
        )}
        {/* מספר נייד בישראל הוא 10 ספרות. קודם הכפתור נדלק כבר ב-9, ומי שחסרה
            לה ספרה לחצה שוב ושוב וקיבלה שגיאה (ביומן: שבע פעמים בדקה) בלי
            לדעת מה לא בסדר. עכשיו כתוב, תוך כדי הקלדה, כמה ספרות חסרות. */}
        {!err && phoneHint(phone) && (
          <p className="t-small text-[var(--muted)] text-center" data-testid="phone-hint">{phoneHint(phone)}</p>
        )}
        {err && <p className="t-small text-[var(--danger)] text-center">{err}</p>}
        {pinFirst && (
          <button onClick={openPin} disabled={busy || !phoneReady(phone)} className="btn btn-primary disabled:opacity-30" data-testid="use-pin">
            כניסה עם הקוד הסודי
          </button>
        )}
        <button
          onClick={sendCode}
          disabled={busy || !phoneReady(phone)}
          className={`btn ${pinFirst ? "btn-secondary" : "btn-primary"} disabled:opacity-30`}
        >
          {busy ? "שולחים…" : cta}
        </button>
        {allowPin && !pinFirst && (
          <button onClick={openPin} disabled={busy || !phoneReady(phone)} className="btn btn-secondary disabled:opacity-30" data-testid="use-pin">
            יש לי קוד סודי
          </button>
        )}

        {!fixed && (
                  <button
          type="button"
          onClick={() => setShowFindHelp(true)}
          className="t-small text-[var(--muted)] underline min-h-11"
        >
          לא יודעים מה המספר?
        </button>
        )}
      </div>

      {showFindHelp && <FindNumber onClose={() => setShowFindHelp(false)} />}
      </>
    );
  }

  return (
    <div className="w-full flex flex-col gap-3">
      <h1 className="t-title text-center">מחכים לקוד</h1>
      <p className="t-sub text-center">
        שלחנו SMS עם קוד של 6 ספרות ל-<bdi>{displayPhone(phone.replace(/\D/g, "").replace(/^0/, "972"))}</bdi>.
        <br />
        כשההודעה מגיעה, מקלידים את הקוד כאן:
      </p>
      {/* שש קופסאות לקוד (מרינה, 11.2026: "משהו עם קוד מגניב"). השדה האמיתי
          הוא עדיין שדה אחד, שקוף, שיושב מעל הקופסאות — כך הדבקה, מילוי
          אוטומטי מהסמס וכל מקלדת עובדים בדיוק כמו קודם, והקופסאות רק מציגות */}
      <div className={`relative ${err ? "code-shake" : ""}`} dir="ltr" data-testid="code-boxes">
        <div className="flex justify-center gap-2" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => {
            const d = code[i] ?? "";
            const active = codeFocus && !codeAll && i === Math.min(code.length, 5) && code.length < 6;
            const sel = codeFocus && codeAll && code.length > 0;
            return (
              <span
                key={i}
                className={`w-12 h-[60px] grid place-items-center text-[28px] font-bold tabular-nums border-[1.5px] transition-colors ${sel && !err ? "bg-[#EFE8F5]" : "bg-white"} ${
                  err
                    ? "border-[var(--danger)] text-[var(--danger)]"
                    : sel
                      ? "border-[var(--ink)]"
                      : active
                        ? "border-[var(--ink)] border-2"
                        : d
                          ? "border-[var(--ink)]"
                          : "border-[var(--line)]"
                }`}
              >
                {d || (active ? <span className="code-caret" /> : "")}
              </span>
            );
          })}
        </div>
      <input
        ref={codeRef}
        value={code}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(v);
          if (err) setErr("");
          // שש ספרות זה סוף הקלט — שולחים לבד, אבל אחרי רגע קצר ולא באמצע
          // הקלדה של המקלדת (composition), ולא את אותו קוד שכבר נדחה
          if (autoRef.current) clearTimeout(autoRef.current);
          const composing = (e.nativeEvent as InputEvent).isComposing;
          if (v.length === 6 && !composing && v !== triedRef.current) {
            autoRef.current = setTimeout(() => {
              triedRef.current = v;
              verify(v);
            }, 350);
          }
        }}
        type="tel"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        aria-label="קוד אימות"
        onFocus={() => setCodeFocus(true)}
        onBlur={() => setCodeFocus(false)}
        onSelect={(e) => {
          const t = e.currentTarget;
          setCodeAll(t.value.length > 0 && t.selectionStart === 0 && t.selectionEnd === t.value.length);
        }}
        className="code-ghost absolute inset-0 w-full h-full text-center text-[16px]"
      />
      </div>
      {err && <p className="t-small text-[var(--danger)] text-center">{err}</p>}
      {busy && <p className="t-small text-[var(--muted)] text-center">רגע…</p>}
      {/* כפתור למי שהשליחה האוטומטית לא קרתה אצלה (מקלדת שלא מדווחת על
          סוף ההקלדה, או קוד שתוקן אחרי שגיאה) */}
      {!busy && code.length === 6 && (
        <button
          type="button"
          onClick={() => { triedRef.current = code; verify(code); }}
          className="btn btn-primary"
          data-testid="code-submit"
        >
          כניסה
        </button>
      )}

      {/* אחרי 2 דקות בלי קוד: כפתור עזרה שמגיע ישר אלינו */}
      {waited < HELP_AFTER ? (
        <p className="t-small text-[var(--muted)] text-center" data-testid="code-wait">
          ההודעה בדרך… אם לא תגיע תוך 2 דקות, יופיע כאן כפתור עזרה.
        </p>
      ) : help === "sent" ? (
        <div role="status" data-testid="code-help-sent" className="bg-[var(--ok-bg)] border border-[var(--ok-line)] p-3.5 text-center">
          <div className="t-body font-bold">קיבלנו! אנחנו על זה</div>
          <p className="t-small text-[var(--muted)] mt-1 leading-relaxed">
            נשלח הודעת וואטסאפ למספר הזה, עם קישור שנכנסים בו בלי קוד.
            אפשר לסגור את המסך ולחכות להודעה.
          </p>
        </div>
      ) : (
        <div className="bg-white border-[1.5px] border-[var(--ink)] p-3.5 text-center" data-testid="code-help-box">
          <div className="t-body font-bold">עברו 2 דקות ועוד אין קוד?</div>
          <p className="t-small text-[var(--muted)] mt-1">לוחצים כאן, ואנחנו נעזור להיכנס.</p>
          <button onClick={askHelp} disabled={help === "busy"} data-testid="code-help"
            className="btn btn-primary w-full mt-2.5 disabled:opacity-50">
            {help === "busy" ? "שולחים…" : "לא קיבלתי קוד"}
          </button>
          {help === "error" && <p className="t-small text-[var(--danger)] mt-2">לא הצלחנו לשלוח. אפשר לנסות שוב.</p>}
        </div>
      )}

      {!fixed && (
        <button onClick={() => setStep("phone")} className="t-small text-[var(--muted)] underline">
          המספר לא נכון? לשנות
        </button>
      )}
      <button
        onClick={sendCode}
        disabled={cooldown > 0 || busy}
        className="t-small text-[var(--muted)] underline disabled:opacity-40 disabled:no-underline"
      >
        {cooldown > 0 ? `לא הגיעה הודעה? אפשר לשלוח שוב בעוד ${cooldown} שניות` : "לא הגיעה הודעה? לשלוח שוב"}
      </button>
    </div>
  );
}

/**
 * "לא יודעים מה המספר?"
 *
 * מרינה, 12.2026: "הרבה ילדים לא יודעים מה המספר שלהם". דפדפן לא יכול לקרוא
 * את המספר של הטלפון, ושיחה שמציגה אותו דורשת שירות בתשלום ("לא בא לי לשלם
 * על עוד שירות"). לכן מראים איפה הוא כתוב בוואטסאפ.
 */
export function FindNumber({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 bg-black/45 z-40" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="find-title" className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-50 bg-white px-gutter pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-h-[85%] overflow-y-auto" data-testid="find-number">
        <div className="flex items-start justify-between">
          <h2 id="find-title" className="text-[20px] font-bold">איך מוצאים את המספר שלי?</h2>
          <CloseX onClick={onClose} testid="find-help-close" />
        </div>
        <ol className="mt-3 flex flex-col gap-3">
          {["פותחים וואטסאפ, ונכנסים להגדרות", "לוחצים על התמונה או השם שלכם", "המספר שלכם כתוב שם"].map((t, i) => (
            <li key={t} className="flex items-center gap-3 text-[17px] leading-snug">
              <span className="w-8 h-8 shrink-0 grid place-items-center bg-[var(--ink)] text-white text-[15px] font-bold" aria-hidden>{i + 1}</span>{t}
            </li>
          ))}
        </ol>
        <p className="border-t border-[var(--line)] pt-3 mt-4 text-[15px] leading-relaxed">אין לכם טלפון? כותבים כאן את המספר של אמא או אבא, והקונים יכתבו אליהם.</p>
      </div>
    </>
  );
}
