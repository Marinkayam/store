"use client";

import { useEffect, useState } from "react";
import { squareImage, MediaError } from "@/lib/media";
import { uploadBlob } from "@/lib/upload-client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { parsePrice } from "@/lib/money";
import { NAME_DEVICE_KEY } from "@/lib/pin-client";
import { STORE_PICK_KEY } from "../dashboard/use-store";
import HomeStall from "../home-stall";
import HelpButton from "../help-button";
import LegalLinks from "../legal-links";
import PasswordField from "../password-field";
import ProductStep from "./product-step";

/**
 * פותחים דוכן: שם וסיסמה במסך אחד, כמו בכל אתר.
 *
 * מרינה, 26.12.2026: "סיבכת את כל ההרשמה, תעשה הכי פשוט שיש", ואז "עדיין אתה
 * מסבך. איך כל האתרים עובדים". אין מספר טלפון, קוד או אישורים בהרשמה. צבע
 * נבחר ב"הדוכן שלי", והמספר ואישור ההורים נדרשים כשפותחים להזמנות (/activate).
 */
export interface DraftProduct { name: string; price: string; imageData: string | null; stock: number }
type View = "name" | "done" | "product";
type Made = { storeId: string; slug: string };

export default function Onboarding() {
  const [view, setView] = useState<View>("name");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [taken, setTaken] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<Made | null>(null);
  const [ref, setRef] = useState<string | null>(null);
  /** כבר מחוברים: הדוכן נשמר בחשבון שלהם, ולא צריך סיסמה */
  const [signedIn, setSignedIn] = useState(false);
  const [p, setP] = useState<DraftProduct>({ name: "", price: "", imageData: null, stock: 1 });

  useEffect(() => {
    try { setRef(JSON.parse(sessionStorage.getItem("duchan-draft") ?? "{}").ref ?? null); } catch { /* אין אחסון */ }
    supabaseBrowser().auth.getUser().then(({ data }) => setSignedIn(!!data.user)).catch(() => {});
  }, []);

  const title = name.trim();

  async function create() {
    if (busy) return;
    if (!title) { setErr("לדוכן צריך שם"); return; }
    setBusy(true); setErr(""); setTaken(null);
    const post = async (url: string, body: unknown) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { ok: r.ok, data: await r.json().catch(() => null) };
    };
    try {
      if (!signedIn) {
        const a = await post("/api/auth/signup", { name: title, password });
        if (!a.ok) { setErr(a.data?.error ?? "לא הצלחנו לשמור. אפשר לנסות שוב."); if (a.data?.taken) setTaken(a.data.suggestions ?? []); return; }
        // החשבון נוצר. אם הדוכן עצמו ייכשל, "לנסות שוב" ממשיך מכאן ולא פותח חשבון נוסף
        setSignedIn(true);
        try { localStorage.setItem(NAME_DEVICE_KEY, title); } catch { /* אין אחסון */ }
      }
      const s = await post("/api/stores", { displayName: title, ref });
      if (!s.ok) { setErr(s.data?.error ?? "לא הצלחנו לשמור. אפשר לנסות שוב."); return; }
      try { sessionStorage.removeItem("duchan-draft"); localStorage.setItem(STORE_PICK_KEY, s.data.storeId); } catch { /* אין אחסון */ }
      setMade(s.data); setView("done");
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally { setBusy(false); }
  }

  async function pick(file: File) {
    setErr("");
    try {
      const reader = new FileReader();
      reader.onload = () => setP((c) => ({ ...c, imageData: reader.result as string }));
      reader.readAsDataURL(await squareImage(file));
    } catch (e) {
      setErr(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה. אפשר לבחור תמונה אחרת.");
    }
  }

  async function addProduct() {
    if (busy || !made) return;
    setBusy(true); setErr("");
    try {
      let image_key: string | null = null;
      if (p.imageData) {
        const up = await uploadBlob("image", await (await fetch(p.imageData)).blob(), made.storeId);
        if ("error" in up) { setErr("התמונה לא עלתה. אפשר לנסות שוב."); return; }
        image_key = up.key;
      }
      const { error } = await supabaseBrowser().from("products").insert({
        store_id: made.storeId, name: p.name.trim().slice(0, 40), price: parsePrice(p.price) ?? 0, image_key, stock: p.stock,
      });
      if (error) { setErr("המוצר לא נשמר. אפשר לנסות שוב."); return; }
      window.location.assign("/dashboard");
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally { setBusy(false); }
  }

  const alert = err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <main className="flex-1 w-full max-w-md mx-auto px-gutter pt-8 pb-0 flex flex-col gap-4">
        {view === "name" && (
          <form onSubmit={(e) => { e.preventDefault(); create(); }} className="flex flex-col gap-4" data-testid="ob-form">
            <HomeStall name={title || "הדוכן שלכם"} className="w-full max-w-[250px] mx-auto block" />
            <h1 className="t-title text-center">פותחים דוכן</h1>
            <div>
              <label htmlFor="stall-name" className="t-small font-medium">שם הדוכן</label>
              <input id="stall-name" name="username" value={name} onChange={(e) => { setName(e.target.value); setTaken(null); setErr(""); }} placeholder="למשל: הדברים של טל" aria-label="שם הדוכן" maxLength={40}
                autoComplete="username" className="field w-full px-4 py-4 mt-1.5 text-[18px]" />
              <p className="t-small text-[var(--muted)] mt-1">כולם רואים אותו, אז בלי שם משפחה.</p>
            </div>
            {!signedIn && <PasswordField value={password} onChange={(v) => { setPassword(v); setErr(""); }} isNew sending={busy} />}
            {alert}
            {taken && (
              <div className="flex flex-col items-center gap-2 -mt-1" data-testid="name-ideas">
                {taken.length > 0 && <p className="text-[15px]">אולי אחד מאלה?</p>}
                <div className="flex flex-wrap justify-center gap-2">
                  {taken.map((t) => <button key={t} type="button" onClick={() => { setName(t); setTaken(null); setErr(""); }} className="bg-white px-3 min-h-11 text-[15px] font-bold">{t}</button>)}
                </div>
                <a href="/login" className="t-small underline min-h-11 pt-2">זה הדוכן שלכם? כניסה</a>
              </div>
            )}
            <button type="submit" disabled={busy} data-testid="ob-save" className="btn btn-primary">{busy ? "פותחים…" : "לפתוח דוכן"}</button>
            {signedIn ? (
              <button type="button" onClick={async () => { await supabaseBrowser().auth.signOut({ scope: "local" }); setSignedIn(false); }} className="t-small text-[var(--muted)] underline min-h-11" data-testid="ob-other">
                הדוכן של מישהו אחר? חשבון חדש
              </button>
            ) : (
              <a href="/login" className="t-small text-center min-h-11 pt-2">כבר יש לכם דוכן? <span className="underline">כניסה</span></a>
            )}
          </form>
        )}

        {view === "done" && made && (
          <div className="flex flex-col gap-4 text-center">
            <HomeStall name={title} celebrate className="w-full max-w-[320px] mx-auto block" />
            <div>
              <h1 className="text-[28px] font-black leading-tight" data-testid="ob-done">יש לכם דוכן!</h1>
              {!password && <p className="t-sub mt-1">הוא נשמר בחשבון שלכם.</p>}
            </div>
            {password && (
              <div className="border-y border-[var(--line)] py-3" data-testid="ob-details">
                <p className="t-sub">כדאי לצלם מסך. ככה נכנסים מטלפון אחר:</p>
                <p className="text-[17px] mt-2">שם: <b>{title}</b></p>
                <p className="text-[17px]">סיסמה: <b dir="auto">{password.trim()}</b></p>
                <button type="button" onClick={() => navigator.clipboard?.writeText(`הדוכן שלי: https://duchan.app/login\nשם: ${title}\nסיסמה: ${password.trim()}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {})} className="underline text-[15px] min-h-11" data-testid="ob-copy">{copied ? "הועתק ✓" : "העתקה"}</button>
              </div>
            )}
            <button onClick={() => { setErr(""); setView("product"); }} className="btn btn-primary" data-testid="ob-add-product">להוסיף מוצר ראשון ←</button>
          </div>
        )}

        {view === "product" && (
          <ProductStep p={p} set={(patch) => setP((c) => ({ ...c, ...patch }))} pick={pick} photoErr={err} busy={busy} onNext={addProduct} onSkip={() => window.location.assign("/dashboard")} />
        )}
        <HelpButton context="פתיחת הדוכן" inline />
        <LegalLinks />
      </main>
    </div>
  );
}
