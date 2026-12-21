"use client";

import { useEffect, useState } from "react";
import { STICKERS, STICKER_PACKS } from "@/lib/stickers";
import CloseX from "@/app/close-x";

/**
 * סטיקרים של דוכן.
 *
 * מרינה, 12.2026: "זה צריך להיות בלי רקע, ואז ילדים פשוט יורידו תמונה ויעלו
 * את זה כסטיקר". כל סטיקר הוא תמונה שקופה (PNG). לוחצים על סטיקר ← "לשמור
 * לטלפון" ← בוואטסאפ: סמל הסטיקרים ← יצירת סטיקר ← בוחרים את התמונה.
 * אפשר גם לשלוח אותו ישר מכאן.
 */
type S = (typeof STICKERS)[number];

async function fileOf(s: S): Promise<File> {
  const blob = await (await fetch(`/stickers/${s.file}.png`)).blob();
  return new File([blob], `duchan-${s.file}.png`, { type: "image/png" });
}

export default function StickersPage() {
  const [open, setOpen] = useState<S | null>(null);
  const [toast, setToast] = useState("");
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function download(s: S) {
    const a = document.createElement("a");
    a.href = `/stickers/${s.file}.png`;
    a.download = `duchan-${s.file}.png`;
    a.click();
  }

  /* לשמור: באייפון מסך השיתוף הוא הדרך לשמור לתמונות ("שמירת תמונה").
     באנדרואיד ובמחשב: הורדה, והתמונה מופיעה בגלריה ובהורדות. */
  async function save(s: S) {
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (iOS) {
      try {
        const f = await fileOf(s);
        if (navigator.canShare?.({ files: [f] })) {
          await navigator.share({ files: [f] });
          return;
        }
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    download(s);
    say("הסטיקר נשמר. עכשיו בוואטסאפ: יצירת סטיקר ← בוחרים אותו");
  }

  async function send(s: S) {
    try {
      const f = await fileOf(s);
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: s.label });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    download(s);
    say("הסטיקר נשמר");
  }

  return (
    <div data-testid="stickers-page">
      <header className="bg-[var(--canvas)] px-gutter pt-2 pb-4 border-b border-[var(--line)]">
        <a href="/dashboard/settings" className="inline-flex items-center gap-1 min-h-11 text-[13px] text-[var(--muted)]">
          <span aria-hidden>→</span> הדוכן שלי
        </a>
        <h1 className="text-[20px] font-bold">סטיקרים של דוכן</h1>
      </header>

      <div className="px-gutter pt-4 pb-10 flex flex-col gap-5">
        {/* איך הופכים לסטיקר בוואטסאפ: שלושה צעדים קצרים */}
        <ol className="flex flex-col gap-1.5 text-[13.5px]" data-testid="stickers-how">
          {["לוחצים על סטיקר ושומרים אותו לטלפון", "בוואטסאפ: סמל הסטיקרים ← יצירת סטיקר", "בוחרים את התמונה, והסטיקר אצלכם"].map((t, i) => (
            <li key={i} className="flex items-center gap-2.5">
              <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-[var(--ink)] text-white text-[12px] font-bold">{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>

        {/* בלי ריבוע צבע מאחור: רואים שהסטיקר שקוף */}
        <ul className="grid grid-cols-3 gap-x-2 gap-y-3 border-t border-[var(--line)] pt-4" data-testid="stickers-grid">
          {STICKERS.map((s) => (
            <li key={s.file}>
              <button
                onClick={() => setOpen(s)}
                className="fx-press w-full aspect-square flex items-center justify-center"
                aria-label={s.label}
                data-testid="sticker"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/stickers/${s.file}.png`} alt="" className="w-full h-full object-contain" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>

        <a href="/stickers/duchan-stickers.zip" download className="text-center text-[13.5px] underline min-h-11 flex items-center justify-center" data-testid="stickers-zip">
          להוריד את כל הסטיקרים בקובץ אחד
        </a>

        {(STICKER_PACKS.whatsapp || STICKER_PACKS.telegram) && (
          <section className="border-t border-[var(--line)] pt-4 flex flex-col gap-2" data-testid="stickers-pack">
            <h2 className="text-[15px] font-bold">כל החבילה בלחיצה</h2>
            {STICKER_PACKS.whatsapp && (
              <a href={STICKER_PACKS.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">
                להוסיף לוואטסאפ
              </a>
            )}
            {STICKER_PACKS.telegram && (
              <a href={STICKER_PACKS.telegram} target="_blank" rel="noopener noreferrer" className="text-center text-[13.5px] underline min-h-11 flex items-center justify-center">
                להוסיף לטלגרם
              </a>
            )}
          </section>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 bg-black/45 z-[90]" onClick={() => setOpen(null)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open.label}
            data-testid="sticker-sheet"
            className="kp-sheet-up fixed bottom-0 inset-x-0 max-w-md mx-auto z-[91] bg-white px-gutter pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-3"
          >
            <CloseX corner onClick={() => setOpen(null)} testid="sticker-x" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/stickers/${open.file}.png`} alt={open.label} className="w-[220px] h-[220px] object-contain" />
            <button onClick={() => save(open)} className="btn btn-primary w-full" data-testid="sticker-save">
              לשמור לטלפון
            </button>
            <button onClick={() => send(open)} className="text-[13.5px] underline min-h-11" data-testid="sticker-send">
              לשלוח למישהו
            </button>
          </div>
        </>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 inset-x-4 mx-auto max-w-sm text-center bg-[var(--ink)] text-white text-[13.5px] px-4 py-2.5 z-[95]">
          {toast}
        </div>
      )}
    </div>
  );
}
