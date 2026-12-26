"use client";

import { useEffect, useState } from "react";
import PasswordField from "./password-field";
import { NAME_DEVICE_KEY } from "@/lib/pin-client";
import { OWNER_WHATSAPP } from "@/lib/pricing";

/** כניסה עם שם הדוכן והסיסמה, כמו בכל אתר (0087) */
export default function NameLogin({ onIn, onPhone }: { onIn: () => void; onPhone: (forgot: boolean) => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [usePhone, setUsePhone] = useState(false);
  const [misses, setMisses] = useState(0);
  useEffect(() => { try { setName(localStorage.getItem(NAME_DEVICE_KEY) ?? ""); } catch { /* אין אחסון */ } }, []);

  async function go() {
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, password }) });
      const d = await r.json().catch(() => null);
      if (!r.ok) {
        setErr(d?.error ?? "לא הצלחנו להיכנס. אפשר לנסות שוב.");
        setUsePhone(!!d?.usePhone || !!d?.locked);
        // טעו פעמיים: מראים מה עושים כששכחו, בלי שיחפשו
        if (misses >= 1) setForgot(true);
        setMisses(misses + 1);
        return;
      }
      try { localStorage.setItem(NAME_DEVICE_KEY, name.trim()); } catch { /* אין אחסון */ }
      onIn();
    } catch { setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע."); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); go(); }} className="w-full flex flex-col gap-4" data-testid="name-login">
      <h1 className="t-title text-center">כניסה לדוכן</h1>
      <div>
        <label htmlFor="login-name" className="t-small font-medium">שם הדוכן</label>
        <input id="login-name" name="username" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} autoComplete="username" maxLength={60} aria-label="שם הדוכן" className="field w-full px-4 py-4 mt-1.5 text-[18px]" />
      </div>
      <PasswordField value={password} onChange={(v) => { setPassword(v); setErr(""); }} />
      {err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>}
      <button type="submit" disabled={busy} className={`btn ${usePhone ? "btn-secondary" : "btn-primary"}`} data-testid="name-enter">{busy ? "רגע…" : "להיכנס"}</button>
      <button type="button" onClick={() => onPhone(false)} className={`btn ${usePhone ? "btn-primary" : "btn-secondary"}`} data-testid="to-phone-login">כניסה עם מספר טלפון</button>
      {forgot
        ? <p className="text-[15px] text-center leading-relaxed" data-testid="forgot-help">יש לדוכן מספר טלפון? <button type="button" onClick={() => onPhone(true)} className="underline font-bold" data-testid="forgot-phone">נכנסים איתו ובוחרים סיסמה חדשה</button>.<br />אין מספר? <a href={`https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent(`היי! שכחתי את הסיסמה לדוכן "${name.trim()}"`)}`} className="underline">כותבים לנו</a>.</p>
        : <button type="button" onClick={() => setForgot(true)} className="t-small text-[var(--muted)] underline min-h-11" data-testid="forgot">שכחתי סיסמה</button>}
    </form>
  );
}
