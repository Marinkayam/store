"use client";

import ExplainerVideo from "@/app/explainer-video";
import { useEffect, useState } from "react";
import { useStore } from "../use-store";
import { supabaseBrowser } from "@/lib/supabase/client";
import { shortStoreLink, storePath } from "@/lib/short-link";
import { productPath } from "@/lib/product-link";
import { formatPrice } from "@/lib/money";
import TikTokCard from "../settings/tiktok-card";
import ClosedStall from "@/app/activate/closed-stall";
import { HOW_IT_OPENS } from "@/app/when-open";
import { coverSlide, fontsReady, mediaSrc, productSlide, type SlideProduct } from "./slides";

/**
 * לטיקטוק ולאינסטגרם.
 *
 * מרינה, 11.2026: "להרבה ילדים יש טיקטוק ואינסטגרם וצריך למצוא איזשהי דרך
 * לממשק בין דוכן לטיקטוק". בנתונים (30 יום): טיקטוק הוא המקור השני של
 * מבקרים, ומי שמגיע משם מוסיף לסל יותר ממי שמגיע מוואטסאפ.
 *
 * מה יש כאן:
 *   1. תמונות מוכנות: פתיחה עם שם הדוכן, ותמונה לכל מוצר עם מחיר והלינק של
 *      המוצר (duchan.app/abcde/12). בטיקטוק מעלים אותן כמצגת תמונות, בלי
 *      לצלם פנים. אותן תמונות מתאימות לסטורי באינסטגרם, עם סטיקר קישור.
 *   2. הלינק הקצר, ורעיונות לסרטון (TikTokCard).
 *   3. לינק לכל מוצר, להעתקה.
 *
 * אין כאן חיבור לחשבון טיקטוק ואין העלאה אוטומטית: זה דורש כניסה של ילדים
 * לטיקטוק דרכנו, וזה לא מתאים לילדים. מגיל 13 בלבד, וכתוב.
 */

type Row = { id: string; name: string; price: number; image_key: string | null; deleted_at: string | null; is_visible: boolean | null };
type Slide = { key: string; label: string; url: string; file: File };

const MAX = 10;

/** טקסטים מוכנים לטיקטוק עם מילת הקוד של הדוכן. בלי אימוג'י, קצר, והמילה בסוף. */
function captions(host: string, code: string) {
  return [
    { label: "לתיאור הסרטון", text: `הדוכן שלי פתוח! רוצים להזמין? מקלידים ${host} בשורה של הדפדפן, וכותבים: ${code}\n#דוכן #duchan` },
    { label: "למוצר חדש", text: `חדש בדוכן! להזמנה: ${host} ← ${code}\n#דוכן #duchan` },
    { label: "לתגובה נעוצה", text: `איך מזמינים? כותבים ${host} בשורה למעלה בדפדפן (לא בגוגל), ואז את המילה: ${code}` },
  ];
}

export default function TikTokPage() {
  const { store, loading } = useStore();
  const [products, setProducts] = useState<SlideProduct[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [toast, setToast] = useState("");
  const [host, setHost] = useState("duchan.app");
  const [code, setCode] = useState<string | null>(null);
  const [renewing, setRenewing] = useState(false);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  };

  useEffect(() => {
    setHost(window.location.host);
    if (!store) return;
    // כל המוצרים, כולל שנמחקו, לפי סדר ההוספה: זה מה שקובע את מספר המוצר בלינק
    supabaseBrowser()
      .from("products")
      .select("id, name, price, image_key, deleted_at, is_visible")
      .eq("store_id", store.id)
      .order("created_at")
      .order("id")
      .then(({ data }) => {
        const all = (data as Row[]) ?? [];
        const list = all
          .map((p, i) => ({ ...p, no: i + 1 }))
          .filter((p) => !p.deleted_at && p.is_visible !== false && p.image_key)
          .map((p) => ({ id: p.id, no: p.no, name: p.name, price: p.price, image_key: p.image_key! }));
        setProducts(list);
        setPicked(new Set(list.slice(0, 6).map((p) => p.id)));
      });
  }, [store]);

  useEffect(() => () => slides.forEach((s) => URL.revokeObjectURL(s.url)), [slides]);

  // מילת הקוד של הדוכן (lib/store-code.ts): בטיקטוק לינק לא לחיץ, מילה אפשר להקליד
  useEffect(() => {
    if (!store?.activated_at) return;
    fetch(`/api/store-code?storeId=${store.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.code && setCode(d.code))
      .catch(() => {});
  }, [store?.id, store?.activated_at]);

  if (loading || !store) return <div className="p-6 text-sm text-[var(--muted)]">רגע…</div>;

  /* דוכן סגור לא משתפים (מרינה, 12.2026): סרטון שמוביל לדוכן שאי אפשר
     להזמין ממנו מבזבז את הקהל. */
  if (!store.activated_at)
    return (
      <div className="px-gutter py-8 flex flex-col items-center text-center gap-3" data-testid="tiktok-locked">
        <ClosedStall name={store.display_name} className="w-full max-w-[280px]" />
        <h1 className="text-[20px] font-black">הדוכן סגור כרגע</h1>
        <p className="text-[13.5px] text-[var(--muted)] leading-relaxed max-w-[20rem]">{HOW_IT_OPENS}</p>
        <a href="/activate" className="w-full max-w-xs bg-[var(--ink)] text-white py-3.5 text-[15px] font-bold">
          לפתוח את הדוכן
        </a>
      </div>
    );

  const storeLink = shortStoreLink(host, store.slug);
  const linkOf = (p: SlideProduct) => `${host}${productPath(store.slug, p.no)}`;
  const chosen = (products ?? []).filter((p) => picked.has(p.id));

  function toggle(id: string) {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else if (n.size < MAX) n.add(id);
      return n;
    });
  }

  async function make() {
    if (!store) return;
    setBusy(true);
    slides.forEach((s) => URL.revokeObjectURL(s.url));
    setSlides([]);
    try {
      await fontsReady();
      const out: Slide[] = [];
      const add = (key: string, label: string, b: Blob | null) => {
        if (b) out.push({ key, label, url: URL.createObjectURL(b), file: new File([b], `duchan-${out.length + 1}.png`, { type: "image/png" }) });
      };
      // עם מילת קוד: על כל התמונות "duchan.app וכותבים: פיל7" במקום לינק
      const bar = code ? { label: `נכנסים ל-${host} וכותבים:`, text: code } : null;
      add("cover", "פתיחה", await coverSlide(store.display_name, store.tagline ?? null, chosen, bar ?? storeLink));
      for (const p of chosen) add(p.id, p.name, await productSlide(p, bar ?? linkOf(p)));
      setSlides(out);
      const files = out.map((s) => s.file);
      // בטלפון: מסך השיתוף עם כל התמונות, ומשם טיקטוק או אינסטגרם
      if (navigator.canShare?.({ files })) {
        try {
          await navigator.share({ files });
        } catch {}
      }
    } catch {
      showToast("לא הצלחנו להכין את התמונות. אפשר לנסות שוב");
    } finally {
      setBusy(false);
    }
  }

  function saveAll() {
    slides.forEach((s, i) =>
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = s.url;
        a.download = s.file.name;
        a.click();
      }, i * 350)
    );
  }

  const copy = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => showToast(m), () => showToast("לא הצלחנו להעתיק"));

  return (
    <div data-testid="tiktok-page">
      <header className="bg-[var(--canvas)] px-gutter pt-2 pb-4 border-b border-[var(--line)]">
        <a href="/dashboard" className="inline-flex items-center gap-1 min-h-11 text-[13px] text-[var(--muted)]">
          <span aria-hidden>→</span> להזמנות
        </a>
        <h1 className="text-[20px] font-bold">לטיקטוק ולאינסטגרם</h1>
        <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-0.5" data-testid="tiktok-age">
          טיקטוק ואינסטגרם מגיל 13. מתחת לגיל הזה, ההורים יכולים להעלות מהחשבון שלהם.
        </p>
      </header>

      <div className="px-gutter pt-5 pb-10 flex flex-col gap-6">
        {/* ── 0. מילת הקוד ──
            מרינה, 12.2026: "אני חייבת פתרון חכם לילדים". בטיקטוק לינק לא
            לחיץ ולילדים אין לינק בביו, וחיפוש של הלינק בגוגל לא מוצא את
            הדוכן (הדוכנים מוסתרים מגוגל בכוונה). מילה אפשר להגיד ולזכור. */}
        {code && (
          <section className="flex flex-col items-center text-center gap-2" aria-labelledby="code-title" data-testid="store-code">
            <h2 id="code-title" className="text-[14px] font-bold text-[var(--muted)]">מילת הקוד של הדוכן</h2>
            <div className="text-[34px] font-black leading-tight" data-testid="store-code-word">{code}</div>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed max-w-xs">
              בטיקטוק אין לינק לחיץ, אז יש מילה.
            </p>
            <ExplainerVideo which="code" compact />
            <ol className="text-right text-[13px] flex flex-col gap-1 w-full max-w-xs mt-1" data-testid="store-code-how">
              {["מעתיקים", "מדביקים בתיאור הסרטון", `כותבים אותה ב-${host} ומגיעים לדוכן`].map((t, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-5 h-5 shrink-0 flex items-center justify-center bg-[var(--ink)] text-white text-[11px] font-bold">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            <button
              onClick={() => copy(captions(host, code)[0].text, "הועתק. מדביקים בתיאור של הסרטון")}
              className="btn btn-primary w-full mt-1"
              data-testid="store-code-copy"
            >
              להעתיק לתיאור הסרטון
            </button>

            {/* מרינה, 12.2026: "לכל חנות קופי להעתקה לטיקטוק עם המילה". המילה
                קבועה, כדי שמי שראה סרטון אחד יוכל לחזור ולהזמין שוב מאותו דוכן */}
            <ul className="w-full text-right border-t border-[var(--line)] mt-2" data-testid="code-captions">
              {captions(host, code).map((c, i) => (
                <li key={c.label} className="flex items-start gap-3 py-3 border-b border-[var(--line)]">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12px] font-bold text-[var(--muted)]">{c.label}</span>
                    <span className="block text-[13px] leading-relaxed mt-0.5 whitespace-pre-line" data-testid={i === 0 ? "store-code-text" : undefined}>{c.text}</span>
                  </span>
                  <button onClick={() => copy(c.text, "הועתק")} className="shrink-0 text-[12.5px] font-bold underline min-h-11 px-1" data-testid="code-caption-copy">
                    העתקה
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[12px] text-[var(--muted)] leading-relaxed max-w-xs mt-1" data-testid="code-fixed">
              המילה נשארת אותה מילה, כדי שקונים יוכלו לחזור ולהזמין שוב. מחליפים רק אם רוצים.
            </p>
            <button
              disabled={renewing}
              onClick={async () => {
                setRenewing(true);
                const r = await fetch("/api/store-code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ storeId: store.id }) }).catch(() => null);
                const d = r?.ok ? await r.json() : null;
                if (d?.code) {
                  setCode(d.code);
                  showToast("יש מילה חדשה. הישנה כבר לא עובדת");
                } else showToast("לא הצלחנו להחליף. אפשר לנסות שוב");
                setRenewing(false);
              }}
              className="text-[12.5px] underline text-[var(--muted)] min-h-11"
              data-testid="store-code-renew"
            >
              להחליף למילה אחרת
            </button>
          </section>
        )}

        {/* ── 1. תמונות ── */}
        <section className="border-t border-[var(--line)] pt-4 flex flex-col gap-3" aria-labelledby="slides-title">
          <h2 id="slides-title" className="text-[16px] font-bold">תמונות מוכנות להעלאה</h2>
          <p className="text-[13px] text-[var(--muted)] leading-relaxed -mt-1.5">
            תמונה עם שם הדוכן, ותמונה לכל מוצר עם המחיר ומילת הקוד. בלי לצלם את עצמכם.
          </p>

          {products === null ? (
            <p className="text-[13px] text-[var(--muted)]">רגע…</p>
          ) : products.length === 0 ? (
            <p className="text-[13px]" data-testid="slides-empty">
              צריך מוצר עם תמונה. <a href="/dashboard/products?new=1" className="underline">להוסיף מוצר</a>
            </p>
          ) : (
            <>
              <p className="text-[12.5px] font-medium">
                אילו מוצרים? <span className="text-[var(--muted)] font-normal">({chosen.length} מתוך עד {MAX})</span>
              </p>
              <ul className="grid grid-cols-4 gap-1.5" data-testid="slides-pick">
                {products.map((p) => {
                  const on = picked.has(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => toggle(p.id)}
                        aria-pressed={on}
                        aria-label={p.name}
                        className={`relative block w-full aspect-square border-2 ${on ? "border-[var(--ink)]" : "border-transparent opacity-50"}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={mediaSrc(p.image_key)} alt="" className="w-full h-full object-cover" />
                        {on && <span className="absolute top-0.5 right-0.5 bg-[var(--ink)] text-white text-[10px] font-bold px-1">✓</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                onClick={make}
                disabled={busy || chosen.length === 0}
                className="bg-[var(--ink)] text-white min-h-12 text-[14px] font-bold disabled:opacity-40"
                data-testid="slides-make"
              >
                {busy ? "מכינים…" : `להכין ${chosen.length + 1} תמונות`}
              </button>
            </>
          )}

          {slides.length > 0 && (
            <div className="flex flex-col gap-3" data-testid="slides-ready">
              <ul className="flex gap-2 overflow-x-auto pb-1">
                {slides.map((s) => (
                  <li key={s.key} className="shrink-0 w-24">
                    <a href={s.url} download={s.file.name} aria-label={`לשמור: ${s.label}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.url} alt={s.label} className="w-24 border border-[var(--line)]" data-testid="slide" />
                    </a>
                  </li>
                ))}
              </ul>
              <button onClick={saveAll} className="border-[1.5px] border-[var(--ink)] min-h-11 text-[13.5px] font-bold" data-testid="slides-save-all">
                לשמור את כל התמונות
              </button>
              <ol className="text-[12.5px] leading-relaxed list-decimal pr-4 flex flex-col gap-1" data-testid="slides-how">
                <li><b>טיקטוק:</b> לוחצים על +, «העלאה», בוחרים את כל התמונות, ומעלים כמצגת תמונות.</li>
                <li><b>אינסטגרם:</b> מעלים תמונה לסטורי ומוסיפים סטיקר «קישור» עם הלינק של הדוכן (שם הוא לחיץ!).</li>
                <li>על כל תמונה כבר כתוב הלינק, אז אפשר להקליד אותו גם בלי ללחוץ.</li>
              </ol>
            </div>
          )}
        </section>

        {/* ── 2. לינק לכל מוצר ── */}
        {products && products.length > 0 && (
          <section className="border-t border-[var(--line)] pt-4" aria-labelledby="links-title" data-testid="product-links">
            <h2 id="links-title" className="text-[16px] font-bold">לינק לכל מוצר</h2>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed mt-0.5">
              סרטון על מוצר אחד? כותבים את הלינק שלו, והקונים מגיעים ישר אליו.
            </p>
            <ul className="mt-2.5">
              {products.slice(0, 30).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2 border-t border-[var(--sand)] first:border-t-0">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] font-medium truncate">{p.name}</span>
                    <span className="block text-[12px] text-[var(--muted)]" dir="ltr" style={{ textAlign: "right" }} data-testid="product-link">
                      {linkOf(p)}
                    </span>
                  </span>
                  <span className="text-[12.5px] text-[var(--muted)] shrink-0">₪{formatPrice(p.price)}</span>
                  <button
                    onClick={() => copy(linkOf(p), "הלינק של המוצר הועתק")}
                    className="shrink-0 border border-[var(--line)] px-3 min-h-10 text-[12.5px] font-medium"
                  >
                    העתקה
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* סטיקרים של דוכן (lib/stickers.ts) */}
        <a href="/dashboard/stickers" className="flex items-center gap-3 border-t border-[var(--line)] pt-4" data-testid="tiktok-stickers-link">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stickers/01-ding.webp" alt="" className="w-14 h-14 shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-bold">סטיקרים של דוכן</span>
            <span className="block text-[12.5px] text-[var(--muted)]">"דינג! הזמנה חדשה", "ארזתי לך!" ועוד, לוואטסאפ</span>
          </span>
          <span aria-hidden className="text-[var(--faint)]">←</span>
        </a>

        {/* ── 3. הלינק ורעיונות לסרטון ── */}
        <div id="video">
          <TikTokCard store={store} onToast={showToast} />
        </div>

        <button onClick={() => copy(`${window.location.origin}${storePath(store.slug)}`, "הלינק הועתק. בסטיקר הקישור באינסטגרם מדביקים אותו")} className="text-[13px] underline min-h-11">
          להעתיק את הלינק המלא לסטיקר באינסטגרם
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-24 right-1/2 translate-x-1/2 bg-[var(--ink)] text-white px-4 py-2.5 text-[13px] z-[90]">{toast}</div>
      )}
    </div>
  );
}
