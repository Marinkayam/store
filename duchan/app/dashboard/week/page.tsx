"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { loadFailed } from "@/lib/load-failed";
import { useStore } from "../use-store";
import Choice from "@/app/choice";
import CloseX from "@/app/close-x";
import Icon from "@/app/icons";
import { currentDeal, dealActive, dealLabel, parseDeal, type Deal } from "@/lib/deals";
import { mediaUrl } from "@/lib/media";
import { formatPrice, parsePrice, typedPrice } from "@/lib/money";
import { storePath } from "@/lib/short-link";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Product } from "@/lib/types";

/**
 * מבצעי השבוע (0089).
 *
 * מרינה, 12.2026: "אפשרות להוסיף לדוכן מבצעי השבוע, ולהפעיל או לכבות את זה,
 * ולהוסיף מוצרים תחת הקטגוריה הזו, שיהיה נוח וקל".
 *
 * מסך אחד, ונשמר בכל לחיצה: למעלה מופיע/כבוי, אחריו מה שבמבצע, ומתחת כל
 * שאר המוצרים. לוחצים על מוצר ← בוחרים מחיר ← הוא במבצע. כשמכבים, המחירים
 * הרגילים חוזרים לבד, והרשימה נשמרת לשבוע הבא.
 */

/** מחירים מוצעים בלחיצה: בערך 20% ו-30% פחות, וחצי */
function suggestions(price: number): number[] {
  const list = [Math.floor(price * 0.8), Math.floor(price * 0.7), Math.round((price / 2) * 100) / 100];
  return [...new Set(list)].filter((n) => n > 0 && n < price);
}

export default function WeekDealsPage() {
  const { store, setStore, loading } = useStore();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [open, setOpen] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  const storeId = store?.id;
  const got = useRef(false);
  const load = useCallback(async () => {
    if (!storeId) return;
    const { data, error } = await supabaseBrowser().from("products").select("*").eq("store_id", storeId).is("deleted_at", null)
      .order("sort_order", { ascending: true }).order("created_at", { ascending: true });
    if (error) {
      if (!got.current) loadFailed("week", error.message);
      return;
    }
    got.current = true;
    setProducts((data as Product[]) ?? []);
  }, [storeId]);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (loading || (store && !products)) return <div className="p-6 text-sm text-[var(--muted)]">רגע…</div>;
  if (!store || !products) return null;

  const on = store.week_on === true;
  const inWeek = products.filter((p) => p.in_week);
  const others = products.filter((p) => !p.in_week && p.is_visible !== false);

  const refreshStall = () =>
    fetch("/api/revalidate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: store.slug }) }).catch(() => {});

  async function toggle(v: boolean): Promise<boolean> {
    const before = store!.week_on ?? null;
    setStore({ ...store!, week_on: v });
    const { error } = await supabaseBrowser().from("stores").update({ week_on: v }).eq("id", store!.id);
    if (error) {
      setStore({ ...store!, week_on: before });
      say("לא נשמר. אפשר לנסות שוב");
      return false;
    }
    refreshStall();
    return true;
  }

  async function saveProduct(p: Product, patch: { in_week: boolean; week_deal: Deal | null }, done: string) {
    setBusy(true);
    const { data, error } = await supabaseBrowser().from("products").update(patch).eq("id", p.id).select("id");
    if (error || !data?.length) {
      setBusy(false);
      say("לא נשמר. אפשר לנסות שוב");
      return;
    }
    setProducts((list) => (list ?? []).map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    // המוצר הראשון מדליק את החלק. מי שכיבו בעצמם נשארים כבויים
    if (patch.in_week && store!.week_on == null) await toggle(true);
    else refreshStall();
    setBusy(false);
    setOpen(null);
    say(done);
  }

  function openProduct(p: Product) {
    const d = parseDeal(p.week_deal);
    setErr("");
    setPrice(d?.type === "sale" ? String(d.price) : "");
    setOpen(p);
  }

  function add(p: Product, deal: Deal | null) {
    if (deal && !dealActive(p.price, deal)) {
      setErr(`המחיר צריך להיות נמוך מ-₪${formatPrice(p.price)}`);
      return;
    }
    saveProduct(p, { in_week: true, week_deal: deal }, p.in_week ? "המחיר עודכן" : "נוסף למבצעי השבוע");
  }

  function addTyped() {
    const n = parsePrice(price);
    if (!open) return;
    if (n == null || n <= 0) {
      setErr("כותבים מחיר, או בוחרים אחד מלמעלה");
      return;
    }
    add(open, { type: "sale", price: n });
  }

  const thumb = (p: Product) => mediaUrl(p.poster_key) ?? mediaUrl(p.image_key);
  const soldOut = (p: Product) => p.track_stock && p.stock === 0;

  return (
    <div>
      <header className="bg-[var(--canvas)] px-gutter pt-6 pb-4 border-b border-[var(--line)]">
        <a href="/dashboard/products" className="text-[13px] text-[var(--muted)] underline min-h-8 inline-flex items-center">→ למוצרים</a>
        <h1 className="text-[20px] font-bold">מבצעי השבוע</h1>
        <p className="text-[13px] text-[var(--muted)] mt-0.5">מוצרים במחיר מיוחד, בראש הדוכן.</p>
      </header>

      <div className="px-gutter pt-5 pb-10 flex flex-col gap-6" data-testid="week-page">
        <div>
          <Choice value={on} onChange={toggle} on="מופיעים בדוכן" off="כבויים" label="להציג את מבצעי השבוע בדוכן" testid="week-toggle" />
          <p className="text-[12.5px] text-[var(--muted)] mt-2" data-testid="week-state">
            {on
              ? inWeek.length ? "מכבים, והמחירים הרגילים חוזרים לבד." : "בוחרים מוצר אחד לפחות, והחלק יופיע."
              : inWeek.length ? "הקונים רואים עכשיו את המחירים הרגילים. הרשימה שמורה." : "בוחרים מוצר, וזה נדלק."}
          </p>
        </div>

        {inWeek.length > 0 && (
          <section data-testid="week-list">
            <h2 className="text-[15px] font-bold mb-1">במבצע השבוע</h2>
            <ul>
              {inWeek.map((p) => {
                const deal = currentDeal(p, true);
                const active = dealActive(p.price, deal);
                const img = thumb(p);
                return (
                  <li key={p.id} className="flex items-center gap-3 border-b border-[var(--line)] py-3" data-testid="week-item">
                    <button onClick={() => openProduct(p)} className="flex-1 min-w-0 flex items-center gap-3 text-right" aria-label={`לשנות את המבצע של ${p.name}`} data-testid="week-edit">
                      <span className="w-14 h-14 shrink-0 bg-[var(--sand)] overflow-hidden grid place-items-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : <Icon name="bag" size={24} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-bold truncate">{p.name}</span>
                        <span className="block text-[13.5px]">
                          {Number(p.price) === 0 ? "בחינם" : !active ? (
                            <>₪{formatPrice(p.price)} <span className="text-[var(--muted)]">· בלי הנחה</span></>
                          ) : deal.type === "sale" ? (
                            <><b>₪{formatPrice(deal.price)}</b> <s className="text-[var(--muted)]">₪{formatPrice(p.price)}</s></>
                          ) : (
                            <><b><bdi>{dealLabel(deal)}</bdi></b> <span className="text-[var(--muted)]">· ₪{formatPrice(p.price)}</span></>
                          )}
                        </span>
                        {(soldOut(p) || p.is_visible === false) && (
                          <span className="block text-[12px] text-[var(--warn-ink)]">{soldOut(p) ? "אזל, ולכן לא מופיע" : "מוסתר, ולכן לא מופיע"}</span>
                        )}
                      </span>
                    </button>
                    <button
                      onClick={() => saveProduct(p, { in_week: false, week_deal: null }, "ירד מהמבצע. המוצר נשאר בדוכן")}
                      disabled={busy}
                      className="shrink-0 min-h-11 px-2 text-[13px] underline text-[var(--muted)] disabled:opacity-50"
                      aria-label={`להוריד את ${p.name} מהמבצע`}
                      data-testid="week-remove"
                    >
                      להוריד
                    </button>
                  </li>
                );
              })}
            </ul>
            {on && store.activated_at && (
              <div className="flex gap-5 mt-2">
                <a href={storePath(store.slug)} target="_blank" rel="noopener noreferrer" className="text-[13.5px] underline min-h-11 flex items-center" data-testid="week-preview">לראות בדוכן</a>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`יש מבצעי השבוע בדוכן שלי! בואו לראות 👇\n${typeof window !== "undefined" ? window.location.origin : ""}${storePath(store.slug)}`)}`}
                  target="_blank" rel="noopener noreferrer" className="text-[13.5px] underline min-h-11 flex items-center" data-testid="week-share"
                >
                  לספר לחברים בוואטסאפ
                </a>
              </div>
            )}
          </section>
        )}

        <section data-testid="week-add">
          <h2 className="text-[15px] font-bold">{inWeek.length ? "להוסיף עוד" : "איזה מוצרים במבצע?"}</h2>
          {others.length === 0 ? (
            <p className="text-[13.5px] text-[var(--muted)] mt-1.5">
              {products.length ? "כל המוצרים כבר במבצע." : <>עוד אין מוצרים. <a href="/dashboard/products?new=1" className="underline">מוסיפים מוצר</a></>}
            </p>
          ) : (
            <>
              <p className="text-[12.5px] text-[var(--muted)] mb-3">לוחצים על מוצר ובוחרים מחיר.</p>
              <ul className="grid grid-cols-3 gap-x-2.5 gap-y-4">
                {others.map((p) => {
                  const img = thumb(p);
                  return (
                    <li key={p.id}>
                      <button onClick={() => openProduct(p)} className={`fx-press w-full text-right ${soldOut(p) ? "opacity-60" : ""}`} data-testid="week-pick">
                        <span className="relative block w-full aspect-square bg-[var(--sand)] overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {img ? <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" /> : <span className="absolute inset-0 grid place-items-center"><Icon name="bag" size={30} /></span>}
                          <span className="absolute bottom-1.5 left-1.5 w-7 h-7 bg-white grid place-items-center text-[18px] leading-none font-bold" aria-hidden>+</span>
                        </span>
                        <span className="block text-[12.5px] font-bold truncate mt-1.5">{p.name}</span>
                        <span className="block text-[12.5px] text-[var(--muted)]">₪{formatPrice(p.price)}{soldOut(p) ? " · אזל" : ""}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 bg-black/45 z-[90]" onClick={() => setOpen(null)} aria-hidden />
          <div
            role="dialog" aria-modal="true" aria-labelledby="week-sheet-title" data-testid="week-sheet"
            className="kp-sheet-up fixed bottom-0 inset-x-0 max-w-md mx-auto z-[91] bg-white px-gutter pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
          >
            <CloseX corner onClick={() => setOpen(null)} testid="week-x" />
            <div className="pl-10">
              <h2 id="week-sheet-title" className="text-[19px] font-black leading-tight">כמה יעלה השבוע?</h2>
              <p className="text-[13.5px] text-[var(--muted)] mt-0.5">{open.name} · המחיר הרגיל ₪{formatPrice(open.price)}</p>
            </div>
            {Number(open.price) > 0 ? (
              <>
                <div className="grid grid-cols-4 gap-2" data-testid="week-chips">
                  {suggestions(Number(open.price)).map((n) => (
                    <button key={n} onClick={() => { setPrice(String(n)); setErr(""); }} aria-pressed={parsePrice(price) === n} data-testid={`week-price-${n}`}
                      className={`min-h-12 text-[15px] font-bold ${parsePrice(price) === n ? "bg-[var(--ink)] text-white" : "bg-[var(--sand)]"}`}>
                      ₪{formatPrice(n)}
                    </button>
                  ))}
                  <button onClick={() => add(open, { type: "free", buy: 1 })} disabled={busy} data-testid="week-free"
                    aria-label="אחד פלוס אחד: קונים אחד, השני מתנה" className="min-h-12 text-[15px] font-bold bg-[var(--sand)]">
                    <bdi>1+1</bdi>
                  </button>
                </div>
                <label className="block text-[13.5px]">
                  או מחיר אחר
                  <span className="flex items-center gap-2 mt-1.5">
                    <span className="text-[18px] font-bold" aria-hidden>₪</span>
                    <input
                      value={price} onChange={(e) => { setPrice(typedPrice(e.target.value)); setErr(""); }}
                      onKeyDown={(e) => e.key === "Enter" && addTyped()}
                      inputMode="decimal" aria-label="מחיר מבצע" data-testid="week-price"
                      className="flex-1 min-w-0 border border-[var(--line)] bg-white px-3 py-3 text-[18px] font-bold"
                    />
                  </span>
                </label>
                {err && <p role="alert" className="text-[13px] text-[var(--danger)]" data-testid="week-error">{err}</p>}
                <button onClick={addTyped} disabled={busy} className="btn btn-primary w-full disabled:opacity-60" data-testid="week-save">
                  {busy ? "שומרים…" : open.in_week ? "לשמור" : "להוסיף למבצע"}
                </button>
                {!open.in_week && (
                  <button onClick={() => add(open, null)} disabled={busy} className="text-[13.5px] underline min-h-11" data-testid="week-no-discount">
                    להוסיף בלי הנחה
                  </button>
                )}
              </>
            ) : (
              <button onClick={() => add(open, null)} disabled={busy} className="btn btn-primary w-full disabled:opacity-60" data-testid="week-save">
                להוסיף, המוצר בחינם
              </button>
            )}
          </div>
        </>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 inset-x-4 mx-auto max-w-sm text-center bg-[var(--ink)] text-white text-[13.5px] px-4 py-2.5 z-[95]" data-testid="week-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
