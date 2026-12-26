"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_COVER, coverCss } from "@/lib/covers";
import { THEMES, themeOrDefault, type ThemeKey } from "@/lib/themes";
import { squareImage, MediaError } from "@/lib/media";
import { uploadBlob } from "@/lib/upload-client";
import { supabaseBrowser } from "@/lib/supabase/client";
import ProductStep from "./product-step";
import SaveStep from "./save-step";
import { clearDraft, readDraft, writeDraft } from "@/lib/draft-store";
import Icon from "../icons";
import HomeStall from "../home-stall";
import HelpButton from "../help-button";
import LegalLinks from "../legal-links";
import { parsePrice, priceText } from "@/lib/money";
import { displayPhone } from "@/lib/phone";

// ארבעה מסכים, דבר אחד בכל אחד: שם → מוצר ראשון → צבע → שומרים (מספר וקוד סודי).
//
// הכל קורה לפני שמבקשים טלפון: הילד/ה רואה דוכן אמיתי עם המוצר שלו/ה,
// ורק אז מחליט/ה אם למסור מספר. המוצר יושב בטיוטה ונוצר באמת אחרי
// שהחשבון נפתח. תיאור, תמונת פרופיל ורקע — בהגדרות, אחר כך.

type Step = 1 | 2 | 3 | 4;

/** מוצר שנוסף לפני שיש חשבון. התמונה יושבת כ-data URL בטיוטה ומועלית
 *  ל-R2 רק אחרי שהדוכן נוצר, כי לפני זה אין storeId לתלות בו קובץ. */
export interface DraftProduct {
  name: string;
  price: string;
  imageData: string | null;
}

interface Draft {
  step: Step;
  displayName: string;
  tagline: string;
  avatarData: string | null;
  cover: string;
  theme: ThemeKey;
  products: DraftProduct[];
  age: string;
  city: string;
  parentAware: boolean;
  ref: string | null;
}

const EMPTY: Draft = {
  step: 1,
  displayName: "",
  tagline: "",
  avatarData: null,
  cover: DEFAULT_COVER.key,
  theme: "cloud",
  products: [],
  age: "",
  city: "",
  parentAware: false,
  ref: null,
};

/** resumed — חזרו לטיוטה מפעם קודמת, ולא התחילו עכשיו */
function loadDraft(): { draft: Draft; resumed: boolean } {
  let incoming: Partial<Draft> = {};
  try { incoming = JSON.parse(sessionStorage.getItem("duchan-draft") ?? "{}"); } catch { /* אין אחסון */ }
  const saved = readDraft<Draft>();
  const base = incoming.displayName ? incoming : saved;
  const draft = { ...EMPTY, ...base, ref: incoming.ref ?? base?.ref ?? null };
  draft.step = Math.min(4, Math.max(1, draft.step)) as Step;
  return { draft, resumed: !!base?.displayName };
}

/**
 * מד ההתקדמות ושורת החזרה — נצמד לראש המסך, לא צף באמצע.
 * משותף לארבעת המסכים.
 */
function StepHeader({ step, onBack }: { step: 1 | 2 | 3 | 4; onBack: () => void }) {
  return (
    <header className="sticky top-0 z-20 bg-[var(--canvas)] border-b border-[var(--line)]">
      <div className="max-w-md mx-auto px-gutter py-3 flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="חזרה"
          className="w-8 h-8 -mr-2 flex items-center justify-center text-[17px] text-[var(--muted)]"
        >
          →
        </button>
        <span className="t-label shrink-0">שלב {step} מתוך 4</span>
        <div className="flex-1 flex gap-1" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="flex-1 h-[3px]"
              style={{ background: n <= step ? "var(--ink)" : "var(--sand)" }}
            />
          ))}
        </div>
      </div>
    </header>
  );
}

export default function Onboarding() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [err, setErr] = useState("");
  const [photoErr, setPhotoErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ slug: string } | null>(null);
  /* הדוכן כבר נוצר אבל המוצר הראשון לא נשמר: "לנסות שוב" ממשיך מכאן,
     בלי לפתוח דוכן שני ובלי לבקש קוד שוב. */
  const [created, setCreated] = useState<{ storeId: string; slug: string } | null>(null);
  /** מוצרים מהטיוטה שכבר נשמרו (לפי מקום), כדי שניסיון חוזר לא ישכפל אותם */
  const savedProducts = useRef(new Set<number>());

  const [resumed, setResumed] = useState<Step | null>(null);
  useEffect(() => { const l = loadDraft(); setDraft(l.draft); setResumed(l.resumed ? l.draft.step : null); }, []);
  const [savedPhone, setSavedPhone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /* מי שכבר מחוברת (למשל נכנסה בקישור מהחמ"ל כי הסמס לא הגיע אליה) לא
     צריכה קוד נוסף כדי לפתוח דוכן: המספר כבר אומת והסשן פתוח. בלי זה היא
     נתקעה בשלב האחרון מול קוד שלא מגיע (מרינה, 11.2026). */
  const [signedIn, setSignedIn] = useState<string | null>(null);
  const [otherPhone, setOtherPhone] = useState(false);
  useEffect(() => {
    supabaseBrowser().auth.getUser().then(({ data }) => {
      const m = data.user?.email?.match(/^(\d{9,15})@phone\.duchan\.app$/);
      if (m) setSignedIn(m[1]);
    });
  }, []);
  useEffect(() => {
    if (draft && !result && draft.displayName) writeDraft(draft);
  }, [draft, result]);

  if (!draft) return null;
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d!, ...patch }));
  /** בהקמה יש מוצר אחד בלבד — הראשון. עוד מוצרים מוסיפים בדשבורד. */
  const first: DraftProduct = draft.products[0] ?? { name: "", price: "", imageData: null };
  const setFirst = (patch: Partial<DraftProduct>) =>
    setDraft((d) => {
      const cur = d!.products[0] ?? { name: "", price: "", imageData: null };
      return { ...d!, products: [{ ...cur, ...patch }] };
    });

  /** תמונת מוצר בהקמה. 600 ולא 900: היא יושבת ב-sessionStorage עד
   *  שנוצר הדוכן, ו-data URL גדול מדי ממלא את המכסה של הדפדפן. */
  async function pickProductPhoto(file: File) {
    setPhotoErr("");
    try {
      const blob = await squareImage(file, 600);
      const reader = new FileReader();
      reader.onload = () => setFirst({ imageData: reader.result as string });
      reader.readAsDataURL(blob);
    } catch (e) {
      setPhotoErr(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה. אפשר לבחור תמונה אחרת.");
    }
  }

  /** נקרא אחרי אימות הטלפון — יש כבר סשן, ולכן זו רק יצירת הדוכן. */
  async function save() {
    setErr("");
    setBusy(true);
    try {
      let data: { storeId: string; slug: string };
      if (created) {
        data = created;
      } else {
        const res = await fetch("/api/stores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: draft!.displayName,
            tagline: draft!.tagline.trim() || undefined,
            theme: draft!.theme,
            coverPreset: draft!.cover,
            parentAware: draft!.parentAware,
            ref: draft!.ref,
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          setErr(body.error ?? "משהו השתבש. אפשר לנסות שוב.");
          return;
        }
        data = body;
        setCreated({ storeId: body.storeId, slug: body.slug });

        // התמונה עולה אחרי שיש דוכן. כישלון כאן לא חוסם — אפשר להעלות שוב.
        if (draft!.avatarData) {
          try {
            const blob = await (await fetch(draft!.avatarData)).blob();
            const up = await fetch("/api/upload", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ kind: "avatar", contentType: blob.type, bytes: blob.size, storeId: data.storeId }),
            });
            if (up.ok) {
              const { url, key } = await up.json();
              const put = await fetch(url, { method: "PUT", headers: { "Content-Type": blob.type }, body: blob });
              if (put.ok) await supabaseBrowser().from("stores").update({ avatar_key: key }).eq("id", data.storeId);
            }
          } catch {}
        }
      }

      // המוצרים שנוספו לפני שהיה חשבון. עכשיו יש storeId, אז אפשר להעלות
      // את התמונות וליצור אותם. מוצר שנכשל לא עוצר את השאר, אבל אז לא
      // מראים "נפתח דוכן" כאילו הכל בסדר: הטיוטה נשארת ויש "לנסות שוב".
      let productFailed = "";
      for (const [i, pr] of draft!.products.entries()) {
        if (!pr.name.trim() || savedProducts.current.has(i)) continue;
        try {
          let imageKey: string | null = null;
          if (pr.imageData) {
            const blob = await (await fetch(pr.imageData)).blob();
            const up = await uploadBlob("image", blob, data.storeId);
            if ("error" in up) {
              productFailed = "הדוכן נפתח, אבל התמונה של המוצר לא עלתה. אפשר לנסות שוב.";
              continue;
            }
            imageKey = up.key;
          }
          const { error } = await supabaseBrowser().from("products").insert({
            store_id: data.storeId,
            name: pr.name.trim().slice(0, 40) || "מוצר",
            price: parsePrice(pr.price) ?? 0,
            image_key: imageKey,
            stock: 1,
          });
          if (error) {
            console.error("[onboarding] draft product failed:", error.message);
            productFailed = "הדוכן נפתח, אבל המוצר לא נשמר. אפשר לנסות שוב.";
            continue;
          }
          savedProducts.current.add(i);
        } catch (e) {
          console.error("[onboarding] draft product failed:", e);
          productFailed = "הדוכן נפתח, אבל המוצר לא נשמר. אפשר לנסות שוב.";
        }
      }
      if (productFailed) {
        setErr(productFailed);
        return;
      }

      clearDraft();
      setResult({ slug: data.slug });
    } catch {
      setErr("אין חיבור לאינטרנט. אפשר לנסות שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  }

  // הערכה שנבחרה, לצביעת התצוגה החיה של הדוכן
  const th = themeOrDefault(draft.theme);

  const barStep = result ? null : draft.step;
  const goBack = () =>
    draft.step === 1 ? (window.location.href = "/") : set({ step: (draft.step - 1) as Step });

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)]">
      <HelpButton context="פתיחת הדוכן" />
      {barStep && <StepHeader step={barStep} onBack={goBack} />}

      <main className="flex-1 w-full max-w-md mx-auto px-gutter pt-8 pb-0 flex flex-col gap-5">
      {resumed === draft.step && !result && (
        <p className="text-center text-[14px] -mt-3" data-testid="ob-resumed">
          שמרנו לכם את מה שהתחלתם.{" "}
          <button onClick={() => { clearDraft(); setDraft({ ...EMPTY, ref: draft.ref }); setResumed(null); }} className="underline" data-testid="ob-restart">להתחיל מחדש</button>
        </p>
      )}
      {/* 1 — שם הדוכן, על השלט של הדוכן */}
      {draft.step === 1 && !result && (
        <div className="w-full flex flex-col gap-4">
          <HomeStall name={draft.displayName.trim() || "הדוכן שלכם"} className="w-full max-w-[250px] mx-auto block -mt-3" />
          <div className="text-center">
            <h1 className="t-title">איך קוראים לדוכן?</h1>
            <p className="t-sub mt-1">כולם רואים את השם, אז בלי שם משפחה.</p>
          </div>
          <input
            value={draft.displayName}
            onChange={(e) => set({ displayName: e.target.value })}
            placeholder="למשל: הדברים של טל"
            aria-label="שם הדוכן"
            maxLength={40}
            autoFocus
            enterKeyHint="next"
            onKeyDown={(e) => e.key === "Enter" && draft.displayName.trim() && set({ step: 2 })}
            className="field w-full px-4 py-4 text-center text-[19px]"
          />
          <button disabled={!draft.displayName.trim()} onClick={() => set({ step: 2 })} data-testid="ob-next" className="btn btn-primary">
            הלאה ←
          </button>
        </div>
      )}

      {/* 2 — המוצר הראשון. מסך אחד, משימה אחת: תמונה, שם, מחיר.
          מרינה, 10.2026, אחרי שנכנסה כמו ילדה: "איזה עמוס זה ולא מובן מה
          לעשות". קודם המסך הזה ערבב עיצוב, תיאור, תמונת פרופיל, 8 רקעים,
          6 ערכות וטופס מוצר — הכל באותו גלילה. */}
      {draft.step === 2 && !result && (
        <ProductStep p={first} set={setFirst} pick={pickProductPhoto} photoErr={photoErr} onNext={() => set({ step: 3 })} onSkip={() => set({ products: [], step: 3 })} />
      )}

      {/* 3 — צבע. רק שש ערכות, עם הדוכן עצמו מעליהן שמשתנה מיד.
          רקע, תיאור ותמונת פרופיל עברו להגדרות: הם לא נחוצים כדי להתחיל. */}
      {draft.step === 3 && !result && (
        <div className="w-full flex flex-col gap-4">
          <div className="text-center">
            <h1 className="t-title">באיזה צבע הדוכן?</h1>
            <p className="t-sub mt-2">אפשר להחליף מתי שרוצים.</p>
          </div>

          <div data-testid="ob-preview" className="overflow-hidden border border-[var(--line)]"
            style={{ background: th.bg, color: th.ink, fontFamily: th.font }}>
            <div className="h-14" style={{ background: coverCss(draft.cover) }} />
            <div className="px-4 pb-4 -mt-3">
              <div className="text-center font-bold text-[16px]">{draft.displayName}</div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                {(draft.products.length ? draft.products : [{ name: "המוצר שלכם", price: "15", imageData: null }]).slice(0, 2).map((pr, i) => (
                  <div key={i} style={{ background: th.surface, border: th.border }}>
                    <div className="h-20 flex items-center justify-center overflow-hidden" style={{ background: th.thumb }}>
                      {pr.imageData
                        ? <img src={pr.imageData} alt="" className="w-full h-full object-cover" />
                        : <Icon name="bag" size={28} tone={th.primary} />}
                    </div>
                    <div className="px-2 py-2">
                      <div className="text-[12.5px] truncate">{pr.name || "מוצר"}</div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[12px] font-bold">{priceText(parsePrice(pr.price) ?? 0)}</span>
                        <span className="px-2 py-1 text-[11px] font-bold"
                          style={{ background: th.primary, color: th.onPrimary }}>לסל</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 12 ערכות בארבעה טורים — כולן נכנסות למסך אחד עם הכפתור */}
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="צבע הדוכן">
            {(Object.entries(THEMES) as [ThemeKey, (typeof THEMES)[ThemeKey]][]).map(([k, tv]) => {
              const on = draft.theme === k;
              return (
                <button key={k} onClick={() => set({ theme: k })}
                  role="radio" aria-checked={on} aria-label={`ערכת ${tv.label}`}
                  className={`min-h-[62px] px-1 flex flex-col items-center justify-center gap-1.5 ${on ? "border-2 border-[var(--ink)]" : "border-[1.5px] border-[var(--line)]"}`}
                  style={{ background: tv.bg }}>
                  <span className="w-7 h-7 flex items-center justify-center" style={{ background: tv.primary }}>
                    {on && <Icon name="check" size={16} tone={tv.onPrimary} />}
                  </span>
                  <span className="text-[12px] font-medium leading-tight text-center" style={{ color: tv.ink }}>{tv.label}</span>
                </button>
              );
            })}
          </div>

          <button onClick={() => set({ step: 4 })} data-testid="ob-next" className="btn btn-primary">
            הלאה ←
          </button>
        </div>
      )}

      {/* 4 — שומרים: ההורים יודעים, מספר, וקוד סודי (0086). בלי לחכות לסמס. */}
      {draft.step === 4 && !result && (
        <div className="w-full flex flex-col gap-3">
          {busy ? (
            <p className="t-body text-center py-10" role="status">שומרים את הדוכן…</p>
          ) : created ? (
            <button onClick={save} data-testid="ob-retry" className="btn btn-primary">
              לנסות שוב
            </button>
          ) : signedIn && !otherPhone ? (
            <div className="flex flex-col gap-3" data-testid="ob-signed-in">
              <h2 className="t-title text-center">אתם כבר מחוברים</h2>
              <p className="t-sub text-center">
                הדוכן יישמר בחשבון של <bdi dir="ltr">{displayPhone(signedIn)}</bdi>.
              </p>
              <label className="flex items-center gap-3 cursor-pointer min-h-12">
                <input type="checkbox" checked={draft.parentAware} onChange={(e) => set({ parentAware: e.target.checked })} aria-label="ההורים שלי יודעים" className="w-7 h-7 shrink-0 accent-[var(--olive)]" />
                <b className="text-[16px]">ההורים שלי יודעים שפתחתי דוכן</b>
              </label>
              <button onClick={save} disabled={!draft.parentAware} data-testid="ob-open-signed" className="btn btn-primary disabled:opacity-30">
                לשמור את הדוכן ←
              </button>
              <button onClick={() => setOtherPhone(true)} className="btn btn-tertiary t-small">
                מספר אחר?
              </button>
            </div>
          ) : (
            <SaveStep parentAware={draft.parentAware} setParentAware={(v) => set({ parentAware: v })} onSaved={(ph) => { setSavedPhone(ph); return save(); }} />
          )}
          {err && <p role="alert" className="t-small text-[var(--danger)] text-center">{err}</p>}
        </div>
      )}

      {/* סיימנו. נכנסים לדוכן עצמו — ומשם מוסיפים מוצרים, כמה שרוצים.
          מסך שנפתח ישר על טופס מוצר בודד גורם להרגשה שזה טופס הרשמה נוסף;
          כרטיס של הדוכן עם מקום ריק למוצר גורם להרגשה שזה כבר שלו/שלה. */}
      {result && draft && (
        <div className="w-full flex flex-col gap-4">
          {/* הרגע הגדול: הדוכן עצמו, עם השם על השלט וקונפטי (מרינה סימנה את
              המסך הזה לעיצוב). קודם: כרטיס חנות קטן עם מוצר חתוך באמצע. */}
          <div className="text-center">
            <HomeStall name={draft.displayName} celebrate className="w-full max-w-[340px] mx-auto block -mt-2" />
            <h1 className="text-[26px] font-black leading-tight mt-1" data-testid="ob-done">הדוכן שלכם נשמר!</h1>
            <p className="t-sub mt-1.5">
              {draft.products.length
                ? "מוסיפים עוד מוצרים, ואז פותחים אותו להזמנות."
                : "מוסיפים מוצר ראשון, ואז פותחים אותו להזמנות."}
            </p>
          </div>

          {draft.products.length ? (
            <div className="flex justify-center gap-2 flex-wrap" aria-label="המוצרים בדוכן">
              {draft.products.map((pr, i) => (
                <div key={i} className="w-[84px] border border-[var(--line)] bg-white">
                  <div className="aspect-square flex items-center justify-center overflow-hidden bg-[var(--canvas)]">
                    {pr.imageData ? <img src={pr.imageData} alt="" className="w-full h-full object-cover" /> : <Icon name="bag" size={22} />}
                  </div>
                  <div className="px-1.5 py-1 text-[11.5px] truncate text-center">{pr.name}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="border-[1.5px] border-dashed border-[#D3D5DC] py-5 text-center t-small text-[var(--muted)]">
              כאן יופיע המוצר הראשון
            </div>
          )}

          {savedPhone && (
            <div className="text-center text-[15px] leading-relaxed" data-testid="ob-how-back">
              חוזרים אליו מכל טלפון: <b>duchan.app</b>, כניסה,<br />המספר <b dir="ltr">{savedPhone}</b> והקוד הסודי.
              <button
                onClick={() => navigator.clipboard?.writeText(`הכניסה לדוכן שלי: https://duchan.app/login\nהמספר: ${savedPhone}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {})}
                className="block mx-auto underline text-[14px] min-h-11"
                data-testid="ob-copy"
              >
                {copied ? "הועתק ✓" : "להעתיק את פרטי הכניסה"}
              </button>
            </div>
          )}

          <a
            href={draft.products.length ? "/dashboard/products" : "/dashboard/products?new=1"}
            className="btn btn-primary"
          >
            {draft.products.length ? "לדוכן שלי" : "להעלות מוצר ראשון"}
          </a>
        </div>
      )}

      <LegalLinks />
      </main>
    </div>
  );
}
