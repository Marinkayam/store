"use client";

import { useState } from "react";
import { type LabStore } from "./data";
import { EmptyPlot, WorldStall } from "./stalls";

/**
 * "הדוכן שלכם נכנס לעיר": בוחרים עיר, וההורה מאשר. כמו באתר החי
 * (/dashboard/market). מרינה, 11.2026: "בגלל שאנחנו רק מתפתחים שיהיה עיר,
 * ואז יהיה אחד ליד השני, ואז שנגדל נוכל לסווג את זה בשכונות". בלי בית ספר
 * ובלי שכבה.
 *
 *   • העיר נבחרת מרשימה (באפליקציה: רשימת היישובים של הלמ"ס).
 *   • ההורה רואה בדיוק מי יראה את הדוכן ומה לא נחשף, לפני שמשהו מופיע.
 *   • הסוף הוא כפתור אחד: להזמין חברים למקום הפנוי שליד.
 */
export type PlaceResult =
  | { kind: "placed"; city: string; invite: boolean }
  | { kind: "link" };

const CITIES = ["יבנה", "רחובות", "אשדוד", "ראשון לציון", "נס ציונה", "גדרה", "מודיעין", "כפר סבא", "חיפה", "ירושלים", "נתניה", "באר שבע"];

type Step = "city" | "parent" | "done" | "declined";

export function ShareIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5V20h14v-7.5" />
    </svg>
  );
}

export default function PlaceSim({ store, neighbor, onDone, onClose }: { store: LabStore; neighbor: LabStore; onDone: (r: PlaceResult) => void; onClose: () => void }) {
  const [step, setStep] = useState<Step>("city");
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");

  const who = store.owner ?? "נועה";
  const typed = q.trim();
  const open = typed.length > 0 && !city;
  const matches = open ? CITIES.filter((c) => c.includes(typed)).slice(0, 6) : [];
  const order: Step[] = ["city", "parent", "done"];
  const at = order.indexOf(step);
  const back = at > 0 && step !== "done" ? order[at - 1] : null;
  const result = (invite: boolean): PlaceResult => ({ kind: "placed", city, invite });

  return (
    <div className="wl-invite wl-where" role="dialog" aria-modal="true" aria-label="הדוכן שלכם נכנס לעיר" data-testid="wl-where" data-step={step}>
      <div className="wl-invite-bar">
        {back ? (
          <button type="button" className="wl-btn wl-chip" onClick={() => setStep(back)} data-testid="wl-place-back">חזרה</button>
        ) : <span className="wl-sim-tag">הדמיה</span>}
        <button type="button" className="wl-sheet-x wl-invite-x" onClick={onClose} aria-label="לסגור" data-testid="wl-place-x">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="wl-invite-body">
        {at >= 0 && (
          <div className="wl-invite-steps" aria-hidden>
            {order.map((s, i) => <span key={s} data-on={i <= at ? "1" : undefined} />)}
          </div>
        )}

        {step === "city" && (
          <>
            <h2>באיזו עיר?</h2>
            <p>הדוכן יעמוד בשוק של העיר, ליד הדוכנים של ילדים מאותה עיר.</p>
            <div className="wl-field">
              <label className="wl-field-label" htmlFor="wl-place-q">עיר או יישוב</label>
              <input
                id="wl-place-q" className="wl-input" value={q} maxLength={30} autoComplete="off" enterKeyHint="search"
                role="combobox" aria-expanded={open} aria-controls="wl-city-list" aria-autocomplete="list"
                onChange={(e) => { setQ(e.target.value); setCity(""); }}
                data-testid="wl-place-q" data-picked={city ? "1" : undefined}
              />
              {open && (
                <div className="wl-combo-list" role="listbox" id="wl-city-list" aria-label="ערים" data-testid="wl-city-list">
                  {matches.map((c, i) => (
                    <button key={c} type="button" role="option" aria-selected={false} className="wl-combo-opt" onClick={() => { setCity(c); setQ(c); }} data-testid={`wl-city-${i}`}>
                      <span>{c}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!typed && <p className="wl-sheet-note">מתחילים להקליד, ובוחרים מהרשימה. לא שואלים שכונה, רחוב או בית.</p>}
            <div className="wl-invite-actions">
              <button type="button" className="wl-btn wl-primary" disabled={!city} onClick={() => setStep("parent")} data-testid="wl-place-next">המשך</button>
            </div>
          </>
        )}

        {step === "parent" && (
          <>
            <h2>צריך אישור של הורה</h2>
            <p>שולחים להורה קישור. כשההורה מאשר, הדוכן נכנס לשוק. ככה הקישור נראה:</p>
            <div className="wl-msg" data-testid="wl-place-parent">
              <b>{who}</b> רוצה שהדוכן ״{store.name}״ ייכנס לשוק של {city} בעיר של דוכן. זו עיר מצוירת בתוך האפליקציה, לא מקום אמיתי.
              <br />
              את הדוכן והמוצרים יראו רק דוכנים מ{city} שההורים שלהם אישרו. בלי שמות, בלי טלפון, בלי שכונה ובלי כתובת.
              <br />
              מי שלא בשוק לא רואה כלום. ההזמנות עובדות כמו היום, ואפשר לצאת מהשוק בכל רגע.
            </div>
            <div className="wl-invite-actions">
              <button type="button" className="wl-btn wl-primary" onClick={() => setStep("done")} data-testid="wl-place-yes">ההורה מאשר (הדמיה)</button>
              <button type="button" className="wl-btn" onClick={() => setStep("declined")} data-testid="wl-place-no">ההורה לא מאשר</button>
            </div>
          </>
        )}

        {step === "done" && (
          <>
            <div className="wl-new-row wl-place-row-art" data-testid="wl-place-art">
              <div className="wl-new-stall wl-new-side" style={{ "--aw": neighbor.awning, "--lavender": neighbor.awning } as React.CSSProperties}>
                <WorldStall store={neighbor} lod="mid" />
              </div>
              <div className="wl-new-stall" style={{ "--aw": store.awning, "--lavender": store.awning } as React.CSSProperties}>
                <WorldStall store={store} lod="near" />
              </div>
              <div className="wl-new-stall wl-new-side"><EmptyPlot lod="mid" invited={false} /></div>
            </div>
            <h2 data-testid="wl-place-title">הדוכן שלכם בשוק של {city}</h2>
            <button type="button" className="wl-btn wl-primary wl-wide wl-share" onClick={() => onDone(result(true))} data-testid="wl-place-share">
              <ShareIcon />
              להזמין חברים
            </button>
            <p className="wl-sheet-note">לידכם יש מקום פנוי. על כל דוכן שנפתח בהזמנתכם מקבלים 60 נקודות, והדוכן שלכם גדל.</p>
            <div className="wl-invite-actions">
              <button type="button" className="wl-btn wl-place-see" onClick={() => onDone(result(false))} data-testid="wl-place-see">לראות את השוק</button>
            </div>
          </>
        )}

        {step === "declined" && (
          <>
            <h2>הדוכן נשאר רק עם הלינק</h2>
            <p>הכול ממשיך לעבוד כמו קודם, ושום דבר לא מופיע בעיר. אפשר לבקש שוב מתי שרוצים.</p>
            <div className="wl-invite-actions">
              <button type="button" className="wl-btn wl-primary" onClick={() => onDone({ kind: "link" })} data-testid="wl-place-ok">הבנתי</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
