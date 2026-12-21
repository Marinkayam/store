"use client";

import { useState } from "react";
import { STICKERS, STICKER_PACKS } from "@/lib/stickers";

/**
 * סטיקרים של דוכן: לוחצים על סטיקר, ונפתח מסך השיתוף של הטלפון (וואטסאפ,
 * טלגרם, אינסטגרם). בוואטסאפ סטיקר שהתקבל אפשר להוסיף למועדפים בלחיצה עליו.
 * במחשב, או בטלפון בלי שיתוף קבצים, הסטיקר נשמר כקובץ.
 */
export default function StickersPage() {
  const [toast, setToast] = useState("");
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  };

  async function send(file: string, label: string) {
    const url = `/stickers/${file}.webp`;
    try {
      const blob = await (await fetch(url)).blob();
      const f = new File([blob], `duchan-${file}.webp`, { type: "image/webp" });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: label });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = `duchan-${file}.webp`;
    a.click();
    say("הסטיקר נשמר");
  }

  return (
    <div data-testid="stickers-page">
      <header className="bg-[var(--canvas)] px-gutter pt-2 pb-4 border-b border-[var(--line)]">
        <a href="/dashboard/settings" className="inline-flex items-center gap-1 min-h-11 text-[13px] text-[var(--muted)]">
          <span aria-hidden>→</span> הדוכן שלי
        </a>
        <h1 className="text-[20px] font-bold">סטיקרים של דוכן</h1>
        <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-0.5">
          לוחצים על סטיקר ושולחים אותו לקונה או לחברים. בוואטסאפ, כשהוא מגיע, לוחצים עליו ובוחרים &quot;הוספה למועדפים&quot;, והוא נשאר אצלכם.
        </p>
      </header>

      <div className="px-gutter pt-4 pb-10 flex flex-col gap-5">
        <ul className="grid grid-cols-3 gap-2" data-testid="stickers-grid">
          {STICKERS.map((s) => (
            <li key={s.file}>
              <button
                onClick={() => send(s.file, s.label)}
                className="fx-press w-full aspect-square bg-[#F3EDF7] flex items-center justify-center p-1.5"
                aria-label={`לשלוח: ${s.label}`}
                data-testid="sticker"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/stickers/${s.file}.webp`} alt="" className="w-full h-full object-contain" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>

        {/* כל החבילה כקובץ אחד: מעלים אותו לאפליקציית סטיקרים (Sticker.ly) או לבוט של טלגרם */}
        <a href="/stickers/duchan-stickers.zip" download className="btn w-full border-[1.5px] border-[var(--ink)] text-center" data-testid="stickers-zip">
          להוריד את כל הסטיקרים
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

      {toast && (
        <div role="status" className="fixed bottom-24 inset-x-0 mx-auto w-fit bg-[var(--ink)] text-white text-[13.5px] px-4 py-2.5 z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
