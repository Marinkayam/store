"use client";

import { useEffect, useState } from "react";
import PhoneVerify, { FindNumber, phoneHint, phoneReady } from "../phone-verify";
import PinBoxes from "../pin-boxes";
import { PIN_DEVICE_KEY } from "@/lib/pin-client";

/**
 * שומרים את הדוכן: מספר וקוד סודי של 4 ספרות, בלי לחכות להודעה (0086).
 *
 * מרינה, 12.2026: "אמרנו שאפשר גם להתחבר עם קוד ולא סמס, השאלה איך מוודאים
 * שהפרטים של הבנאדם נשמרים". החשבון נוצר מיד, ונכנסים אליו מכל טלפון עם
 * המספר והקוד. את המספר מאמתים פעם אחת, לפני שהדוכן נפתח להזמנות (/activate).
 */
type View = "phone" | "pin" | "exists" | "sms" | "has-stall";

export default function SaveStep({ parentAware, setParentAware, onSaved }: { parentAware: boolean; setParentAware: (v: boolean) => void; onSaved: (phone: string) => void | Promise<void> }) {
  const [view, setView] = useState<View>("phone");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState(false);
  useEffect(() => {
    try { const last = localStorage.getItem("duchan-last-phone"); if (last) setPhone(last); } catch { /* אין אחסון */ }
  }, []);

  const remember = () => { try { localStorage.setItem("duchan-last-phone", phone); localStorage.setItem(PIN_DEVICE_KEY, "1"); } catch { /* אין אחסון */ } };
  const send = (url: string) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, pin }) });

  async function save() {
    if (busy || pin.length !== 4) return;
    setBusy(true); setErr("");
    try {
      const r = await send("/api/auth/pin/signup");
      const d = await r.json().catch(() => null);
      if (r.ok) { remember(); await onSaved(phone); return; }
      if (d?.exists) {
        // אולי זה החשבון שלהם, עם אותו קוד סודי
        const l = await send("/api/auth/pin/login");
        const ld = await l.json().catch(() => null);
        if (l.ok) { remember(); if (ld?.hasStore) setView("has-stall"); else await onSaved(phone); return; }
        setView("exists"); return;
      }
      setErr(d?.error ?? "לא הצלחנו לשמור. אפשר לנסות שוב.");
      if (d?.weak) setPin("");
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally { setBusy(false); }
  }

  const verified = async ({ hasStore }: { hasStore: boolean }) => { if (hasStore) setView("has-stall"); else await onSaved(phone); };

  if (view === "has-stall")
    return (
      <div className="flex flex-col gap-3 text-center" data-testid="ob-has-stall">
        <h1 className="t-title">כבר יש לכם דוכן</h1>
        <p className="t-sub">נכנסתם לחשבון שלכם. מה עושים עם הדוכן שבניתם עכשיו?</p>
        <a href="/dashboard" className="btn btn-primary" data-testid="ob-my-stall">לדוכן שכבר יש לי</a>
        <button onClick={() => onSaved(phone)} className="btn btn-secondary" data-testid="ob-another">לשמור גם אותו, כדוכן נוסף</button>
      </div>
    );

  if (view === "exists" || view === "sms")
    return (
      <div data-testid={view === "exists" ? "ob-exists" : "ob-sms-view"}>
        <PhoneVerify
          title={view === "exists" ? "למספר הזה כבר יש חשבון" : "מאמתים בהודעה"}
          subtitle={view === "exists" ? "שולחים אליו קוד, ונכנסים. מה שבניתם עכשיו שמור." : "נשלח קוד ב-SMS למספר הזה."}
          cta="לשלוח לי קוד" initialPhone={phone} allowPin={view === "exists"} onVerified={verified}
        />
        <button onClick={() => { setErr(""); setView("phone"); }} className="btn btn-tertiary t-small w-full mt-2">מספר אחר</button>
      </div>
    );

  if (view === "pin")
    return (
      <div className="flex flex-col gap-4 text-center" data-testid="ob-pin">
        <div>
          <h1 className="t-title">בוחרים קוד סודי</h1>
          <p className="t-sub mt-1">4 ספרות שקל לזכור. לא מספרים לאף אחד.</p>
        </div>
        <PinBoxes value={pin} onChange={(v) => { setPin(v); setErr(""); }} err={!!err} label="קוד סודי חדש" />
        {err && <p role="alert" className="t-small text-[var(--danger)]">{err}</p>}
        {/* המספר בגדול: טעות בספרה כאן = לא מוצאים את הדוכן אחר כך */}
        <p className="text-[15px] leading-relaxed">
          בפעם הבאה נכנסים עם<br /><b className="text-[21px] tabular-nums" dir="ltr" data-testid="ob-phone-shown">{pretty(phone)}</b> והקוד הזה.
        </p>
        <button onClick={save} disabled={busy || pin.length !== 4} className="btn btn-primary disabled:opacity-30" data-testid="ob-save">{busy ? "שומרים…" : "לשמור את הדוכן ←"}</button>
        <button onClick={() => { setErr(""); setView("phone"); }} className="t-small text-[var(--muted)] underline min-h-11">המספר לא נכון? לשנות</button>
      </div>
    );

  const next = () => phoneReady(phone) && parentAware && setView("pin");
  return (
    <div className="flex flex-col gap-4" data-testid="ob-save-step">
      <div className="text-center">
        <h1 className="t-title">שומרים את הדוכן</h1>
        <p className="t-sub mt-1">כדי שתוכלו לחזור אליו מכל טלפון.</p>
      </div>
      <div>
        <label htmlFor="ob-phone" className="t-small font-medium">מספר הטלפון שלכם, או של הורה</label>
        <input id="ob-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="050-123-4567" aria-label="מספר טלפון"
          className="field w-full px-4 py-4 mt-1.5 text-center text-[20px] tracking-wide" onKeyDown={(e) => e.key === "Enter" && next()} />
        {phoneHint(phone) && <p className="t-small text-[var(--muted)] text-center mt-1" data-testid="phone-hint">{phoneHint(phone)}</p>}
      </div>
      <label className="flex items-center gap-3 cursor-pointer min-h-12">
        <input type="checkbox" checked={parentAware} onChange={(e) => setParentAware(e.target.checked)} aria-label="ההורים שלי יודעים" className="w-7 h-7 shrink-0 accent-[var(--olive)]" />
        <span><b className="block text-[16px]">ההורים שלי יודעים שפתחתי דוכן</b><span className="t-small text-[var(--muted)]">כי אנשים אמיתיים מזמינים ממנו.</span></span>
      </label>
      <button onClick={next} disabled={!phoneReady(phone) || !parentAware} className="btn btn-primary disabled:opacity-30" data-testid="ob-to-pin">הלאה ←</button>
      <div className="flex justify-center gap-5">
        <button onClick={() => setFind(true)} className="t-small text-[var(--muted)] underline min-h-11">לא יודעים מה המספר?</button>
        <button onClick={() => phoneReady(phone) && parentAware && setView("sms")} disabled={!phoneReady(phone) || !parentAware} className="t-small text-[var(--muted)] underline min-h-11 disabled:hidden" data-testid="ob-sms">עדיף קוד ב-SMS</button>
      </div>
      {find && <FindNumber onClose={() => setFind(false)} />}
    </div>
  );
}

const pretty = (raw: string) => { const d = raw.replace(/\D/g, "").replace(/^972/, "0"); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : raw; };
