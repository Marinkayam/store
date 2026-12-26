"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import PasswordField from "@/app/password-field";
import { NAME_DEVICE_KEY, PIN_LATER_KEY, safeNext } from "@/lib/pin-client";

/**
 * "סיסמה וכניסה": שם וסיסמה, כדי להיכנס מכל טלפון בלי לחכות להודעה.
 * דוכן ותיק (עם טלפון) בוחר כאן שם וסיסמה, ומי שכבר יש להם מחליפים סיסמה.
 * ?offer=1 — הצעה אחרי כניסה עם מספר: אפשר "לא עכשיו", ואז לא מציעים שוב חודש.
 */
function Password() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const offer = params.get("offer") === "1";
  const [state, setState] = useState<{ loginName: string | null } | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (offer) {
      try { if (Number(localStorage.getItem(PIN_LATER_KEY) ?? 0) > Date.now()) return window.location.replace(next); } catch { /* אין אחסון */ }
    }
    fetch("/api/auth/pin", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return window.location.replace(`/login?next=${encodeURIComponent("/pin")}`);
        const d = r.ok ? await r.json() : null;
        setState({ loginName: d?.loginName ?? null }); setName(d?.loginName ?? d?.stall ?? "");
      })
      .catch(() => setState({ loginName: null }));
  }, [next, offer]);

  async function save() {
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, password }) });
      const d = await r.json().catch(() => null);
      if (!r.ok) return setErr(d?.error ?? "לא הצלחנו לשמור. אפשר לנסות שוב");
      try { localStorage.setItem(NAME_DEVICE_KEY, name.trim()); } catch { /* אין אחסון */ }
      setDone(true);
    } catch { setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע."); } finally { setBusy(false); }
  }

  function later() {
    try { localStorage.setItem(PIN_LATER_KEY, String(Date.now() + 30 * 24 * 3600_000)); } catch { /* אין אחסון */ }
    window.location.assign(next);
  }

  if (!state) return null;
  if (done)
    return (
      <div className="w-full max-w-sm flex flex-col gap-3 text-center" data-testid="password-saved">
        <h1 className="t-title">נשמר</h1>
        <p className="t-sub">נכנסים מכל טלפון עם השם<br /><b className="text-[20px] text-[var(--ink)]">{name.trim()}</b><br />והסיסמה שבחרתם.</p>
        <a href={next} className="btn btn-primary mt-2" data-testid="password-continue">המשך</a>
      </div>
    );
  const has = !!state.loginName;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="w-full max-w-sm flex flex-col gap-4" data-testid="password-page">
      <div className="text-center">
        <h1 className="t-title">{has ? "סיסמה חדשה" : "בוחרים סיסמה"}</h1>
        {!has && <p className="t-sub mt-1">בפעם הבאה נכנסים איתה, בלי לחכות להודעה.</p>}
      </div>
      <div>
        <label htmlFor="login-name" className="t-small font-medium">שם הכניסה</label>
        <input id="login-name" name="username" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} readOnly={has} autoComplete="username" maxLength={40} aria-label="שם הכניסה"
          className={`w-full px-4 mt-1.5 text-[18px] ${has ? "bg-transparent font-bold px-0" : "field py-4"}`} data-testid="login-name" />
      </div>
      <PasswordField value={password} onChange={(v) => { setPassword(v); setErr(""); }} isNew sending={busy} />
      {err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary" data-testid="password-save">{busy ? "שומרים…" : "לשמור"}</button>
      {offer
        ? <button type="button" onClick={later} className="t-small text-[var(--muted)] underline min-h-11" data-testid="pin-later">לא עכשיו</button>
        : <a href={next} className="t-small text-[var(--muted)] underline min-h-11 inline-flex items-center justify-center">חזרה</a>}
    </form>
  );
}

export default function PasswordPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col items-center justify-center px-gutter py-8">
      <Suspense><Password /></Suspense>
    </main>
  );
}
