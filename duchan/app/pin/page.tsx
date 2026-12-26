"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Icon from "@/app/icons";
import PinBoxes from "@/app/pin-boxes";
import PasswordField from "@/app/password-field";
import { PIN_DEVICE_KEY, PIN_LATER_KEY, safeNext } from "@/lib/pin-client";

/**
 * לבחור קוד סודי, כדי להיכנס בפעם הבאה בלי סמס (מרינה, 12.2026).
 * מגיעים לכאן פעם אחת אחרי כניסה בסמס או בקישור, ומ"הדוכן שלי".
 * ?offer=1 — הצעה אחרי כניסה: אפשר "לא עכשיו", ואז לא מציעים שוב חודש.
 */
function Pin() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const offer = params.get("offer") === "1";
  const [state, setState] = useState<{ has: boolean; loginName?: string | null } | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (offer) {
      try {
        if (Number(localStorage.getItem(PIN_LATER_KEY) ?? 0) > Date.now()) return window.location.replace(next);
      } catch { /* אין אחסון */ }
    }
    fetch("/api/auth/pin", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return window.location.replace(`/login?next=${encodeURIComponent("/pin")}`);
        setState(r.ok ? await r.json() : { has: false });
      })
      .catch(() => setState({ has: false }));
  }, [next, offer]);

  async function save() {
    if (busy || (!state?.loginName && pin.length !== 4)) return;
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/auth/pin", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) return setErr(d?.error ?? "לא הצלחנו לשמור. אפשר לנסות שוב");
      try { localStorage.setItem(PIN_DEVICE_KEY, "1"); } catch { /* אין אחסון */ }
      setDone(true);
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  function later() {
    try { localStorage.setItem(PIN_LATER_KEY, String(Date.now() + 30 * 24 * 3600_000)); } catch { /* אין אחסון */ }
    window.location.assign(next);
  }

  if (!state) return null;

  if (state.loginName)
    return (
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="w-full max-w-sm flex flex-col gap-4" data-testid="password-page">
        <h1 className="t-title text-center" data-testid={done ? "password-saved" : undefined}>{done ? "הסיסמה הוחלפה" : "סיסמה חדשה"}</h1>
        <p className="t-sub text-center">שם הכניסה שלכם: <b data-testid="login-name">{state.loginName}</b></p>
        {!done && <><input type="hidden" name="username" autoComplete="username" value={state.loginName} readOnly /><PasswordField value={pin} onChange={(v) => { setPin(v); setErr(""); }} isNew /></>}
        {err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>}
        {done ? <a href={next} className="btn btn-primary">המשך</a> : <button type="submit" disabled={busy} className="btn btn-primary" data-testid="password-save">{busy ? "שומרים…" : "לשמור"}</button>}
        {!done && <a href={next} className="t-small text-[var(--muted)] underline min-h-11 inline-flex items-center justify-center">חזרה</a>}
      </form>
    );

  return (
    <div className="w-full max-w-sm flex flex-col items-center gap-4 text-center" data-testid="pin-page">
      <span className="w-24 h-24 rounded-full bg-[#EFE8F5] grid place-items-center"><Icon name="lock" size={48} /></span>
      {done ? (
        <>
          <h1 className="t-title" data-testid="pin-saved">הקוד הסודי נשמר</h1>
          <p className="t-sub">בפעם הבאה נכנסים עם מספר הטלפון והקוד <b>{pin}</b>.<br />לא מספרים אותו לאף אחד, גם לא לחברים.</p>
          <a href={next} className="btn btn-primary w-full" data-testid="pin-continue">המשך</a>
        </>
      ) : (
        <>
          <h1 className="t-title">{state.has ? "קוד סודי חדש" : "בוחרים קוד סודי"}</h1>
          <p className="t-sub">{state.has ? "כבר יש לכם קוד. החדש יחליף אותו." : "4 ספרות שקל לזכור."}<br />בפעם הבאה נכנסים איתן, בלי לחכות להודעה.</p>
          <div className="w-full py-1"><PinBoxes value={pin} onChange={(v) => { setPin(v); setErr(""); }} err={!!err} label="קוד סודי חדש" /></div>
          {err && <p role="alert" className="t-small text-[var(--danger)]">{err}</p>}
          <button onClick={save} disabled={busy || pin.length !== 4} className="btn btn-primary w-full disabled:opacity-30" data-testid="pin-save">
            {busy ? "שומרים…" : "לשמור"}
          </button>
          {offer
            ? <button onClick={later} className="t-small text-[var(--muted)] underline min-h-11" data-testid="pin-later">לא עכשיו</button>
            : <a href={next} className="t-small text-[var(--muted)] underline min-h-11 inline-flex items-center">חזרה</a>}
        </>
      )}
    </div>
  );
}

export default function PinPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col items-center justify-center px-gutter py-8">
      <Suspense><Pin /></Suspense>
    </main>
  );
}
