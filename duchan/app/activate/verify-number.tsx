"use client";

import { useState } from "react";
import PhoneVerify from "../phone-verify";
import { STORE_PICK_KEY } from "../dashboard/use-store";

/**
 * המספר שאליו יכתבו הקונים. נרשמים בלי מספר, ומוסיפים אותו פעם אחת, עם
 * ההורים, לפני שהדוכן נפתח. הקוד בהודעה מוודא שהוא באמת שלהם.
 *
 * למספר כבר יש דוכן? שואלים אם גם הוא שלהם (0088): "כן" מחבר את שניהם לחשבון
 * אחד, "לא" משאיר אותם נפרדים (הורה אחד, שני ילדים).
 */
type Link = { token: string; stall: string; phone: string };

export default function VerifyNumber({ storeId, token, phone, bare = false, onDone }: {
  storeId: string; token?: string;
  /** מספר שכבר נכתב ועוד לא אומת */ phone?: string | null;
  /** הכותרת כבר כתובה מעליו */ bare?: boolean;
  onDone: (phone: string) => void;
}) {
  const [link, setLink] = useState<Link | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function join() {
    if (!link || busy) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/auth/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: link.token }) }).catch(() => null);
    // טעינה מלאה: הכניסה עברה לחשבון המשותף, ונשארים בדוכן שפותחים עכשיו
    if (r?.ok) { try { localStorage.setItem(STORE_PICK_KEY, storeId); } catch { /* אין אחסון */ } window.location.reload(); return; }
    setErr((await r?.json().catch(() => null))?.error ?? "אין חיבור לאינטרנט. אפשר לנסות שוב.");
    setBusy(false);
  }

  if (link)
    return (
      <div className="flex flex-col gap-3 text-center" data-testid="link-ask">
        <p className="text-[18px] font-bold leading-snug">למספר הזה כבר יש דוכן: &quot;{link.stall}&quot;.<br />גם הוא שלכם?</p>
        {err && <p role="alert" className="t-small text-[var(--danger)]">{err}</p>}
        <button onClick={join} disabled={busy} className="btn btn-primary" data-testid="link-yes">{busy ? "רגע…" : "כן, לחבר את שניהם"}</button>
        <button onClick={() => onDone(link.phone)} disabled={busy} className="btn btn-secondary" data-testid="link-no">לא, של מישהו אחר במשפחה</button>
      </div>
    );

  return (
    <div data-testid="add-number">
      <PhoneVerify
        title={bare ? "" : "לאיזה מספר יישלחו ההזמנות?"} subtitle={token ? "שלכם, או של הילד או הילדה. שולחים אליו קוד." : "של אחד ההורים, או שלכם. שולחים אליו קוד."} plain={!!token} cta="לשלוח קוד"
        initialPhone={phone ?? undefined} fixed={!!phone} attach={phone ? undefined : { storeId, token }}
        onVerified={(r) => (r.link ? setLink({ ...r.link, phone: r.phone }) : onDone(r.phone))}
      />
    </div>
  );
}
