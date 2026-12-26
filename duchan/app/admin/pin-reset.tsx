"use client";

import { useState } from "react";

/** דוכן בלי מספר טלפון ששכחו את הסיסמה שלו: סיסמה חדשה, מוכנה לשליחה */
export default function PinReset({ storeId }: { storeId: string }) {
  const [out, setOut] = useState("");
  async function reset() {
    if (!window.confirm("לתת סיסמה חדשה? הקודמת תפסיק לעבוד.")) return;
    const d = await fetch("/api/admin/pin-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId }) }).then((r) => r.json()).catch(() => null);
    if (!d?.password) return setOut(d?.error ?? "לא הצלחנו לאפס");
    const text = `הכניסה לדוכן: https://duchan.app/login\nשם הדוכן: ${d.name}\nהסיסמה החדשה: ${d.password}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setOut(`${text}\n(הועתק)`);
  }
  return (
    <div className="text-[12px]">
      <p className="text-[var(--muted)]">עוד אין מספר טלפון. נכנסים עם שם הדוכן והסיסמה.</p>
      <button onClick={reset} className="border border-[var(--line)] bg-white px-2.5 py-1.5 mt-1" data-testid="pin-reset">שכחו? סיסמה חדשה</button>
      {out && <p className="whitespace-pre-line mt-2 font-bold" data-testid="pin-reset-out">{out}</p>}
    </div>
  );
}
