"use client";

import Chevron from "@/app/chevron";
import CloseX from "@/app/close-x";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadFailed } from "@/lib/load-failed";
import { missingInDb } from "@/lib/db-error";
import { newUuid } from "@/lib/uuid";
import Choice from "@/app/choice";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useStore, confettiBurst } from "../use-store";
import {
  squareImage,
  posterFrom,
  validateGalleryVideo,
  gifVideo,
  startRecording,
  openCamera,
  mediaUrl,
  MediaError,
  RECORD_SECONDS,
  type RecorderHandle,
} from "@/lib/media";
import { uploadBlob } from "@/lib/upload-client";
import type { Product } from "@/lib/types";
import { PICKABLE } from "@/lib/badges";
import Icon from "@/app/icons";
import Dock from "@/app/dashboard/dock";
import ContactNote from "@/app/contact-note";
import HomeStall from "@/app/home-stall";
import { formatPrice, parsePrice, priceText, typedPrice } from "@/lib/money";
import { dealActive, dealExplain, dealLabel, parseDeal, type Deal } from "@/lib/deals";
import { buildOptionStock, parseOptionStock } from "@/lib/option-stock";
import SortList from "./sort-list";
import BulkAdd from "./bulk-add";
import CategoryDesigner from "./category-designer";
import CategorySort from "./category-sort";
import { defaultDropInput, dropProblem, dropShort, dropWhen, isUpcoming, israelInputToIso, toLocalInput } from "@/lib/drop";
import { kupaCheck } from "../kupa/use-kupa";
import ExplainerVideo from "../../explainer-video";
import { storePath } from "@/lib/short-link";
import { productPath } from "@/lib/product-link";
import { HOW_IT_OPENS } from "@/app/when-open";

// מוצרים: CRUD + מדיה. מחיקה היא תמיד soft delete (שחזור 30 יום).
// טיוטת עריכה נשמרת ב-localStorage לפי מזהה מוצר — טופס לא מתנקה עד שהשרת אישר.

interface EditState {
  id: string | null; // null = חדש
  /** עוד תמונות (0079), מפתחות שכבר עלו. עד 4 */
  extraImages: string[];
  name: string;
  description: string;
  price: string;
  trackStock: boolean;
  stock: number;
  isVisible: boolean;
  // צבע ומידה הם שני מתגים נפרדים ונבדלים, לא שדה טקסט חופשי לשם הקטגוריה —
  // וזו הסיבה שילדה לא יכולה יותר לרשום "צהוב" בתור שם השדה בטעות: אין שדה
  // כזה. המוצר תומך בציר בחירה אחד, ולכן הם מוציאים זה את זה.
  optionKind: "none" | "color" | "size";
  optionList: string[]; // ["ורוד", "כחול"], שדה נפרד לכל ערך, לא פסיקים
  /** מלאי לכל אפשרות (0065): כמה יש מכל צבע. optionCounts מקביל ל-optionList */
  perOption: boolean;
  optionCounts: number[];
  categories: string[]; // מוצר יכול לשבת בכמה קטגוריות (0046)
  badge: "rare" | "sale" | null;
  /** ⭐ מומלץ — בחלק המומלצים בראש הדוכן (0053) */
  featured: boolean;
  /** 🎁 שקית הפתעה (0056) */
  isMystery: boolean;
  /** 🔥 דרופ (0056): נפתח בזמן קבוע. dropInput בפורמט של datetime-local */
  dropOn: boolean;
  dropInput: string;
  /** מבצע (0064): בלי · מחיר מבצע · 1+1 · כמות במחיר. ראה lib/deals.ts */
  dealKind: "none" | Deal["type"];
  dealSalePrice: string;
  dealFreeBuy: number;
  dealBundleQty: number;
  dealBundlePrice: string;
  imageKey: string | null;
  videoKey: string | null;
  posterKey: string | null;
  pendingImage: Blob | null;
  pendingVideo: Blob | null;
  pendingPoster: Blob | null;
  previewUrl: string | null;
  previewIsVideo: boolean;
  // הקובץ הגולמי שנבחר עכשיו, לפני עיבוד לריבוע — כדי שאפשר יהיה למקם
  // מחדש בלי לבקש ממנה לצלם שוב. null לתמונה שכבר שמורה (אין לנו את
  // הקובץ המקורי שלה יותר).
  pendingImageRaw: File | Blob | null;
  imagePos: { x: number; y: number };
}

const EMPTY_EDIT: EditState = {
  id: null,
  extraImages: [],
  name: "",
  description: "",
  price: "",
  trackStock: true,
  stock: 1,
  isVisible: true,
  optionKind: "none",
  optionList: [""],
  perOption: true,
  optionCounts: [1],
  categories: [],
  badge: null,
  featured: false,
  isMystery: false,
  dropOn: false,
  dropInput: "",
  dealKind: "none",
  dealSalePrice: "",
  dealFreeBuy: 1,
  dealBundleQty: 2,
  dealBundlePrice: "",
  imageKey: null,
  videoKey: null,
  posterKey: null,
  pendingImage: null,
  pendingVideo: null,
  pendingPoster: null,
  previewUrl: null,
  previewIsVideo: false,
  pendingImageRaw: null,
  imagePos: { x: 50, y: 50 },
};

/** מבצע שמור → שדות הטופס */
function dealFields(d: Deal | null): Pick<EditState, "dealKind" | "dealSalePrice" | "dealFreeBuy" | "dealBundleQty" | "dealBundlePrice"> {
  return {
    dealKind: d?.type ?? "none",
    dealSalePrice: d?.type === "sale" ? String(d.price) : "",
    dealFreeBuy: d?.type === "free" ? d.buy : 1,
    dealBundleQty: d?.type === "bundle" ? d.qty : 2,
    dealBundlePrice: d?.type === "bundle" ? String(d.price) : "",
  };
}

/** הטופס → מבצע לשמירה. null = בלי מבצע (או שעוד לא מילאו מחיר). */
function dealFromEdit(e: EditState): Deal | null {
  if (e.dealKind === "sale") {
    const price = parsePrice(e.dealSalePrice);
    return price && price > 0 ? { type: "sale", price } : null;
  }
  if (e.dealKind === "free") return { type: "free", buy: e.dealFreeBuy };
  if (e.dealKind === "bundle") {
    const price = parsePrice(e.dealBundlePrice);
    return price && price > 0 ? { type: "bundle", qty: e.dealBundleQty, price } : null;
  }
  return null;
}

/** מה לא בסדר במבצע, במשפט שילדה מבינה. null = בסדר. */
function dealProblem(e: EditState): string | null {
  if (e.dealKind === "none" || e.dealKind === "free") return null;
  const price = parsePrice(e.price) ?? 0;
  const deal = dealFromEdit(e);
  if (!deal) return e.dealKind === "sale" ? "כמה עולה במבצע? צריך לכתוב מחיר" : `כמה עולים ${e.dealBundleQty} ביחד? צריך לכתוב מחיר`;
  if (!dealActive(price, deal)) {
    return e.dealKind === "sale"
      ? `מחיר המבצע צריך להיות פחות מ-₪${formatPrice(price)}`
      : `${e.dealBundleQty} ביחד צריכים לעלות פחות מ-₪${formatPrice(price * e.dealBundleQty)}`;
  }
  return null;
}

/** הקטגוריות של מוצר — המערך החדש, או הקטגוריה הישנה היחידה (0045) */
const productCats = (p: Product) => (p.categories?.length ? p.categories : p.category ? [p.category] : []);

/** תגית בשורת מוצר. לכולן אותו גובה ואותה מסגרת (שקופה כשאין קו), כדי
 *  שהמקווקווה לא תצא גבוהה מהשאר; והטקסט נשבר לשורה במקום להיחתך. */
const CHIP =
  "inline-flex items-center gap-1 min-h-[26px] max-w-full px-2 py-0.5 border border-transparent text-[12px] leading-snug text-right break-words";

export default function ProductsPage() {
  const { store, setStore, loading } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [catSorting, setCatSorting] = useState(false);
  const [designOpen, setDesignOpen] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  /* אישור "בחינם" כשהמחיר 0. מוצר שכבר שמור בחינם נחשב מאושר */
  const [freeOk, setFreeOk] = useState(false);
  /* חלון "בחינם?" — נפתח כשיוצאים משדה המחיר עם 0, או בשמירה */
  const [freeAsk, setFreeAsk] = useState(false);
  useEffect(() => {
    setFreeOk(!!edit?.id && Number(edit?.price) === 0 && edit?.price !== "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit ? edit.id ?? "new" : null]);
  /* "עוד אפשרויות" בעורך — סגור כברירת מחדל. מי שפתחה פעם אחת (מוכרת
     ותיקה שמשתמשת בדרופים, צבעים, קטגוריות) תמצא אותו פתוח גם בפעם הבאה. */
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    try {
      setMoreOpen(localStorage.getItem("duchan-editor-more") === "1");
    } catch {}
  }, []);
  const toggleMore = () =>
    setMoreOpen((o) => {
      try {
        localStorage.setItem("duchan-editor-more", o ? "0" : "1");
      } catch {}
      return !o;
    });
  // "+ קטגוריה" בשורת מוצר: פותחים את העורך וגוללים ישר לבחירת הקטגוריה
  const [focusCats, setFocusCats] = useState(false);
  const [sorting, setSorting] = useState(false);
  /* לשתף מוצר אחד: הלינק הקצר שלו (lib/product-link). המספר הוא המקום לפי סדר
     ההוספה, כולל מוצרים שנמחקו, כמו במסך הטיקטוק, כדי שלינק ישן ימשיך לעבוד */
  async function shareProduct() {
    if (!store || !edit?.id) return;
    const { data } = await supabaseBrowser().from("products").select("id").eq("store_id", store.id).order("created_at").order("id");
    const no = (data ?? []).findIndex((r) => r.id === edit.id) + 1;
    if (no < 1) return showToast("לא הצלחנו ליצור לינק. אפשר לנסות שוב");
    const link = `${window.location.origin}${productPath(store.slug, no)}`;
    const text = `${edit.name.trim()} בדוכן שלי:\n${link}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      return; // ביטלו את חלון השיתוף
    }
    navigator.clipboard?.writeText(link).then(() => showToast("הלינק למוצר הועתק"), () => showToast(link));
  }
  /* חיפוש ברשימה (מרינה, 12.2026). רק בדוכן עם הרבה מוצרים */
  const [q, setQ] = useState("");
  /** כמה מוצרים בבת אחת — התמונות שנבחרו מהגלריה (bulk-add.tsx) */
  const [bulkFiles, setBulkFiles] = useState<File[] | null>(null);
  const bulkRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!edit || !focusCats) return;
    const t = setTimeout(() => {
      document.getElementById("editor-categories")?.scrollIntoView({ block: "center", behavior: "smooth" });
      setFocusCats(false);
    }, 250);
    return () => clearTimeout(t);
  }, [edit, focusCats]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  // המוצר הראשון נשמר עכשיו — הרגע שבו הדוכן מפסיק להיות ריק
  const [celebrate, setCelebrate] = useState(false);
  /* "חדש אצלי בדוכן": אחרי מוצר חדש, הצעה לספר לחברים. מרינה, 11.2026
     ("תתחיל הכל", סעיף 6): 21 דוכנים פתוחים לא העלו מוצר בשבועיים, ומוצר
     חדש הוא סיבה טובה לשלוח שוב את הלינק. */
  const [justAdded, setJustAdded] = useState<{ name: string; price: string } | null>(null);
  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(null), 7000);
    return () => clearTimeout(t);
  }, [justAdded]);

  // הקלטה
  const [recOpen, setRecOpen] = useState(false);
  const [recLive, setRecLive] = useState(false);
  const [recProgress, setRecProgress] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const handleRef = useRef<RecorderHandle | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rafRef = useRef(0);
  /** עולה בכל פתיחה וסגירה של המצלמה: מצלמה שנפתחה אחרי שכבר סגרו נכבית מיד */
  const recSession = useRef(0);
  // יציאה מהדף בזמן שהמצלמה פתוחה: מכבים אותה, אחרת הנורית נשארת דולקת
  useEffect(
    () => () => {
      recSession.current++;
      handleRef.current?.cancel();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      cancelAnimationFrame(rafRef.current);
    },
    []
  );
  /** סרטון מהגלריה בהכנה (בלי פסקול): השמירה מחכה לו */
  const [videoPrep, setVideoPrep] = useState(false);

  const photoRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  /* עוד תמונות למוצר (0079): עולות מיד כשבוחרים, כמו בהעלאה של כמה בבת אחת */
  const extraRef = useRef<HTMLInputElement>(null);
  const [extraBusy, setExtraBusy] = useState(false);
  async function onExtraPhotos(files: FileList | null) {
    if (!files?.length || !store || !edit) return;
    const room = 4 - edit.extraImages.length;
    const picked = [...files].slice(0, Math.max(0, room));
    if (!picked.length) return;
    setExtraBusy(true);
    try {
      for (const f of picked) {
        let blob: Blob;
        try {
          blob = await squareImage(f, 900, "cover", { x: 50, y: 50 });
        } catch {
          showToast("את התמונה הזו לא הצלחנו לפתוח");
          continue;
        }
        const r = await uploadBlob("image", blob, store.id);
        if ("error" in r) {
          showToast(r.error);
          break;
        }
        setEdit((cur) => cur && { ...cur, extraImages: [...cur.extraImages, r.key].slice(0, 4) });
      }
    } finally {
      setExtraBusy(false);
      if (extraRef.current) extraRef.current.value = "";
    }
  }

  // כתיבה אוטומטית (פרימיום)
  const [aiBusy, setAiBusy] = useState(false);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  useEffect(() => {
    if (!celebrate) return;
    const w = window.innerWidth;
    [0.25, 0.5, 0.75].forEach((x, i) =>
      setTimeout(() => confettiBurst(w * x, window.innerHeight * 0.28), i * 140)
    );
  }, [celebrate]);

  /**
   * הבחירות כפי שיישמרו: שדות ריקים וכפולים נופלים. מקור אמת אחד גם
   * לשבבים בעורך וגם לשמירה — אחרת היא רואה שלוש בחירות ובחנות מופיעות שתיים.
   */
  const optionValues = useMemo(
    // התקרה עלתה מ-12 ל-30 (2026-09): יש מוכרות עם עשרות וריאציות אמיתיות
    () => [...new Set((edit?.optionList ?? []).map((o) => o.trim()).filter(Boolean))].slice(0, 30),
    [edit?.optionList]
  );

  /** דף החנות מוגש מקאש של 60 שניות — מרעננים אותו מיד אחרי שינוי מוצרים */
  const refreshStorePage = () => {
    if (!store) return;
    fetch("/api/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: store.slug }),
    }).catch(() => {});
  };

  /** מבקש מה-AI תיאור למוצר על סמך התמונה שבעורך */
  async function writeDescription() {
    if (!edit || !store || aiBusy) return;
    const blob = edit.pendingImage;
    // תמונה חדשה נשלחת מהדפדפן; תמונה שכבר נשמרה נמשכת בשרת לפי המפתח,
    // כדי שגם עריכה של מוצר ותיק תוכל לקבל תיאור בלי לצלם מחדש.
    const savedKey = !blob ? edit.imageKey ?? edit.posterKey : null;
    if (!blob && !savedKey) {
      showToast("קודם מוסיפים תמונה");
      return;
    }
    setAiBusy(true);
    try {
      const base64 = blob
        ? await new Promise<string>((res, rej) => {
            const r = new FileReader();
            r.onload = () => res((r.result as string).split(",")[1] ?? "");
            r.onerror = rej;
            r.readAsDataURL(blob);
          })
        : null;
      const resp = await fetch("/api/ai/describe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: store.id,
          ...(base64 ? { imageBase64: base64, mediaType: blob!.type } : { imageKey: savedKey }),
          productName: edit.name,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error ?? "לא הצלחנו לכתוב תיאור. אפשר לנסות שוב");
        return;
      }
      setEdit((e) => e && { ...e, description: data.description });
      showToast("כתבנו תיאור, אפשר לשנות אותו");
    } catch {
      showToast("אין חיבור לאינטרנט. אפשר לנסות שוב");
    } finally {
      setAiBusy(false);
    }
  }

  const gotProducts = useRef(false);
  const refresh = useCallback(async () => {
    if (!store) return;
    const supa = supabaseBrowser();
    const { data, error } = await supa
      .from("products")
      .select("*")
      .eq("store_id", store.id)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    // לא נטען זה לא "0 מוצרים" (lib/load-failed.ts)
    if (error) {
      if (!gotProducts.current) loadFailed("products", error.message);
      return;
    }
    gotProducts.current = true;
    setProducts((data as Product[]) ?? []);
  }, [store]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /**
   * ?new=1 — הגעה ישירה מסוף פתיחת הדוכן. פותח את העורך מיד, כדי שהמשפט
   * "בואי נוסיף את המוצר הראשון שלך" (בכרטיס השיתוף) יימשך לפעולה ולא למסך רשימה ריק.
   */
  const [autoOpened, setAutoOpened] = useState(false);
  useEffect(() => {
    if (autoOpened || !store) return;
    const qs = new URLSearchParams(window.location.search);
    /* ?edit={id}: מ"רצו מוצרים שאזלו" (wanted-card.tsx), ישר לעריכת המוצר */
    const editId = qs.get("edit");
    if (editId) {
      const p = products.find((x) => x.id === editId);
      if (!p) return; // המוצרים עוד נטענים
      setAutoOpened(true);
      openEditor(p);
      window.history.replaceState({}, "", "/dashboard/products");
      return;
    }
    if (qs.get("new") !== "1") return;
    setAutoOpened(true);
    // &name= מרעיון בצעד "מוצר ראשון" (lib/sell-ideas.ts): השם כבר כתוב, ואפשר לשנות
    const fresh = { ...EMPTY_EDIT, name: (qs.get("name") ?? "").trim().slice(0, 40) };
    editBase.current = fresh;
    setEdit(fresh);
    window.history.replaceState({}, "", "/dashboard/products");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, autoOpened, products]);

  /* ---------- קטגוריות של החנות ---------- */
  async function saveCategories(next: string[]): Promise<boolean> {
    if (!store) return false;
    const cleaned = [...new Set(next.map((c) => c.trim()).filter(Boolean))].slice(0, 20);
    const supa = supabaseBrowser();
    const { error } = await supa.from("stores").update({ categories: cleaned }).eq("id", store.id);
    if (error) {
      // העמודה עוד לא בדאטהבייס — אומרים את זה במקום להיכשל בשקט
      showToast("לא הצלחנו לשמור את הקטגוריות. אפשר לנסות שוב מאוחר יותר");
      return false;
    }
    setStore({ ...store, categories: cleaned });
    refreshStorePage(); // שהסדר והקטגוריות החדשות ייראו בדוכן מיד, לא אחרי דקה
    return true;
  }

  /* קטגוריה חדשה מתוך עורך המוצר: נשמרת לדוכן ונבחרת למוצר הזה מיד,
     בלי לצאת מהעורך ולחזור לכרטיס הקטגוריות */
  const [catDraft, setCatDraft] = useState<string | null>(null);
  async function addCategoryFromEditor() {
    const name = (catDraft ?? "").trim();
    if (!name) return setCatDraft(null);
    const exists = (store?.categories ?? []).includes(name);
    if (!exists && !(await saveCategories([...(store?.categories ?? []), name]))) return;
    setEdit((s) => s && { ...s, categories: s.categories.includes(name) ? s.categories : [...s.categories, name] });
    setCatDraft(null);
  }

  function addCategory() {
    const parts = newCategory.split(/[,\n]/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length) return;
    setNewCategory("");
    saveCategories([...(store?.categories ?? []), ...parts]);
  }

  /* ---------- טיוטות ----------
     טיוטה נכתבת רק אחרי שינוי אמיתי, ולא שומרת מלאי: המלאי תמיד מה-DB
     (הזמנה ששולמה בינתיים מורידה אותו, וטיוטה ישנה הייתה מחזירה אותו).
     מוצר חדש: המפתח כולל את הדוכן, כדי שטיוטה לא תעבור מדוכן לדוכן. */
  const draftKey = (id: string | null) => `duchan-product-draft-${id ?? `new-${store?.id ?? ""}`}`;
  const draftJson = (e: EditState) =>
    JSON.stringify({ name: e.name, description: e.description, price: e.price, optionKind: e.optionKind, optionList: e.optionList });
  /** העורך כפי שנפתח מה-DB (או מהרעיון), לפני טיוטה: מולו בודקים אם השתנה משהו */
  const editBase = useRef<EditState | null>(null);
  const editSnap = (e: EditState) =>
    JSON.stringify({ ...e, pendingImage: null, pendingVideo: null, pendingPoster: null, pendingImageRaw: null, previewUrl: null, previewIsVideo: null, imagePos: null });
  const hasUnsaved = (e: EditState) =>
    !!(e.pendingImage || e.pendingVideo) || videoPrep || !editBase.current || editSnap(e) !== editSnap(editBase.current);

  /** סגירה ב-X או בלחיצה על הרקע. שינויים או תמונה שלא נשמרו: שואלים קודם. */
  function closeEditor() {
    if (!edit) return;
    if (hasUnsaved(edit)) {
      if (!window.confirm("לצאת בלי לשמור?")) return;
    } else {
      try {
        localStorage.removeItem(draftKey(edit.id));
      } catch {}
    }
    setEdit(null);
  }

  function openEditor(p: Product | null, idea?: { name: string; price: string }) {
    setCatDraft(null);
    /* מוצר ששמור בחינם נפתח כבר מאושר, באותו רינדור, ולא רגע אחרי */
    setFreeOk(!!p && Number(p.price) === 0);
    setFreeAsk(false);
    let base: EditState;
    if (p) {
      base = {
        ...EMPTY_EDIT,
        id: p.id,
        extraImages: p.extra_images ?? [],
        name: p.name,
        description: p.description ?? "",
        price: String(p.price),
        trackStock: p.track_stock,
        // מוצר ישן עם שם קטגוריה חופשי (למשל מהבאג הקודם) נטען כברירת מחדל
        // כ"צבע" — היא יכולה פשוט לעבור למידה אם זה מה שהתכוונו אליו
        optionKind: !p.options?.length ? "none" : p.option_label === "מידה" ? "size" : "color",
        optionList: p.options?.length ? p.options : [""],
        // מוצר ותיק עם צבעים ובלי מלאי לכל צבע נשאר כמו שהיה (מלאי אחד),
        // עד שבוחרים "לכל צבע בנפרד" — אחרת הוא היה נפתח עם אפסים ו"אזל"
        perOption: p.options?.length ? !!parseOptionStock(p.option_stock) : true,
        optionCounts: (p.options?.length ? p.options : [""]).map((o) => parseOptionStock(p.option_stock)?.[o] ?? (p.options?.length ? 0 : 1)),
        // המערך החדש גובר; מוצר ישן עם קטגוריה יחידה נטען כרשימה של אחת
        categories: p.categories?.length ? p.categories : p.category ? [p.category] : [],
        badge: p.badge ?? null,
        featured: p.featured === true,
        isMystery: p.is_mystery === true,
        // דרופ שכבר נפתח הוא מוצר רגיל — לא מציגים זמן שעבר
        dropOn: isUpcoming(p.drop_at, Date.now()),
        dropInput: isUpcoming(p.drop_at, Date.now()) ? toLocalInput(p.drop_at) : "",
        ...dealFields(parseDeal(p.deal)),
        stock: p.stock,
        isVisible: p.is_visible !== false,
        imageKey: p.image_key,
        videoKey: p.video_key,
        posterKey: p.poster_key,
        previewUrl: mediaUrl(p.video_key) ?? mediaUrl(p.image_key),
        previewIsVideo: !!p.video_key,
      };
    } else {
      base = { ...EMPTY_EDIT, ...(idea ?? {}) };
    }
    editBase.current = base;
    // שחזור טיוטה אם יש. טיוטה ריקה לא דורסת כלום (גם לא שם של רעיון),
    // ומלאי (perOption, optionCounts, stock) לא משוחזר אף פעם: הוא תמיד מה-DB.
    try {
      const raw = localStorage.getItem(draftKey(p?.id ?? null));
      const d = raw ? JSON.parse(raw) : null;
      const list: string[] | null =
        Array.isArray(d?.optionList) && d.optionList.every((o: unknown) => typeof o === "string") ? d.optionList : null;
      const empty = !d || (!d.name && !d.description && !d.price && !list?.some((o) => o.trim()));
      if (!empty) {
        const from = base;
        const optionList = list ?? from.optionList;
        base = {
          ...from,
          name: d.name || from.name,
          description: d.description ?? from.description,
          price: d.price || from.price,
          optionKind: d.optionKind ?? from.optionKind,
          optionList,
          // הכמות לכל אפשרות לפי השם, מה-DB. אפשרות שקיימת רק בטיוטה מתחילה
          // ב-1, כמו אפשרות שמוסיפים עכשיו בעורך.
          optionCounts: optionList.map((o) => {
            const j = from.optionList.indexOf(o);
            return j >= 0 ? from.optionCounts[j] ?? 0 : 1;
          }),
        };
      }
    } catch {}
    setEdit(base);
  }

  useEffect(() => {
    if (!edit) return;
    try {
      // רק אחרי שינוי אמיתי. חזרה בדיוק למה שהיה מוחקת את הטיוטה.
      if (editBase.current && draftJson(edit) === draftJson(editBase.current)) localStorage.removeItem(draftKey(edit.id));
      else localStorage.setItem(draftKey(edit.id), draftJson(edit));
    } catch {}
  }, [edit]);

  /* ---------- מדיה ---------- */
  async function onPhoto(file: File) {
    // בלי ה-try הזה, תמונה שהדפדפן לא מפענח (HEIC מאייפון) מפילה את הפונקציה
    // בשקט: הילדה בוחרת תמונה, לא קורה כלום, ואין מה להגיד לה.
    let blob: Blob;
    try {
      blob = await squareImage(file, 900, "cover", { x: 50, y: 50 });
    } catch (e) {
      showToast(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה. אפשר לנסות תמונה אחרת");
      return;
    }
    setEdit((e) =>
      e && {
        ...e,
        pendingImage: blob,
        pendingImageRaw: file,
        imagePos: { x: 50, y: 50 },
        pendingVideo: null,
        pendingPoster: null,
        videoKey: null,
        posterKey: null,
        // גולמי, לא מעובד: כדי שאפשר יהיה לגרור ולמקם בלי לחתוך שום דבר לצמיתות
        previewUrl: URL.createObjectURL(file),
        previewIsVideo: false,
      }
    );
  }

  /* ---------- מיקום תמונה: גוררים כדי לבחור מה יופיע בריבוע ---------- */
  const posDrag = useRef<{ x: number; y: number; pos: { x: number; y: number } } | null>(null);

  function onPosPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!edit?.pendingImageRaw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    posDrag.current = { x: e.clientX, y: e.clientY, pos: edit.imagePos };
  }

  function onPosPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!posDrag.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - posDrag.current.x;
    const dy = e.clientY - posDrag.current.y;
    // גרירה ימינה חושפת את הצד השמאלי של התמונה — ולכן האחוז זז הפוך לתנועת האצבע
    const clamp = (n: number) => Math.min(100, Math.max(0, n));
    const nx = clamp(posDrag.current.pos.x - (dx / box.width) * 100);
    const ny = clamp(posDrag.current.pos.y - (dy / box.height) * 100);
    setEdit((s) => s && { ...s, imagePos: { x: nx, y: ny } });
  }

  async function onPosPointerUp() {
    if (!posDrag.current) return;
    posDrag.current = null;
    if (!edit?.pendingImageRaw) return;
    try {
      const blob = await squareImage(edit.pendingImageRaw, 900, "cover", edit.imagePos);
      setEdit((s) => s && { ...s, pendingImage: blob });
    } catch {}
  }

  async function onGalleryVideo(file: File) {
    const check = await validateGalleryVideo(file);
    if (!check.ok) {
      showToast(check.reason);
      return;
    }
    /* מקודדים מחדש בלי פסקול ובלי מטא-דאטה (audio: false, CLAUDE.md §9).
       המקור לא עולה אף פעם: הוא כולל את הקולות של הבית. */
    setVideoPrep(true);
    setToast("מכינים את הסרטון… כמה שניות");
    const light = await gifVideo(file).catch(() => null);
    setVideoPrep(false);
    setToast("");
    if (!light) {
      showToast("הדפדפן הזה לא מצליח להכין את הסרטון. אפשר לצלם סרטון עם \"לצלם\"");
      return;
    }
    const url = URL.createObjectURL(light);
    const poster = await posterFrom(url);
    setEdit((e) =>
      e && {
        ...e,
        pendingVideo: light,
        pendingPoster: poster,
        pendingImage: null,
        imageKey: null,
        previewUrl: url,
        previewIsVideo: true,
      }
    );
  }

  async function openRecorder() {
    setRecOpen(true);
    const session = ++recSession.current;
    try {
      const stream = await openCamera();
      // נסגר (או שיצאו מהדף) לפני שהמצלמה הספיקה להיפתח
      if (session !== recSession.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (e) {
      if (session !== recSession.current) return;
      showToast(e instanceof MediaError ? e.message : "אין גישה למצלמה. אפשר לבחור 'וידאו מהגלריה'");
      setRecOpen(false);
    }
  }

  function closeRecorder() {
    recSession.current++;
    handleRef.current?.cancel();
    handleRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    cancelAnimationFrame(rafRef.current);
    setRecLive(false);
    setRecProgress(0);
    setRecOpen(false);
  }

  async function recStart() {
    if (!streamRef.current || recLive) return;
    setRecLive(true);
    const t0 = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / (RECORD_SECONDS * 1000));
      setRecProgress(p);
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    tick();

    const handle = await startRecording(streamRef.current);
    handleRef.current = handle;
    const blob = await handle.result;
    cancelAnimationFrame(rafRef.current);
    setRecLive(false);
    setRecProgress(0);

    if (blob && blob.size > 0) {
      const url = URL.createObjectURL(blob);
      const poster = await posterFrom(url);
      setEdit((e) =>
        e && {
          ...e,
          pendingVideo: blob,
          pendingPoster: poster,
          pendingImage: null,
          imageKey: null,
          previewUrl: url,
          previewIsVideo: true,
        }
      );
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setRecOpen(false);
      showToast("הוידאו מוכן. כדי לשמור אותו לוחצים \"שמירה\"");
    }
  }

  function recStop() {
    handleRef.current?.stop();
  }

  /* ---------- שמירה ---------- */
  const newId = useRef<string | null>(null);
  useEffect(() => {
    if (!edit) newId.current = null; // העורך נסגר: המוצר הבא הוא מוצר אחר
  }, [edit]);
  async function save() {
    if (!edit || !store || busy || videoPrep) return;
    // 0 בטעות לא נשמר כ"בחינם" בשקט: קודם עונים על "בחינם?"
    if (edit.price !== "" && Number(edit.price) === 0 && !freeOk) {
      setFreeAsk(true);
      return;
    }
    // דרופ: בודקים את הזמן לפני שמעלים מדיה — זמן שעבר היה פותח את המוצר מיד
    if (edit.dropOn) {
      const problem = dropProblem(edit.dropInput);
      if (problem) {
        showToast(problem);
        document.getElementById("editor-drop")?.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    const badDeal = dealProblem(edit);
    if (badDeal) {
      showToast(badDeal);
      document.getElementById("editor-deal")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setBusy(true);
    try {
      const supa = supabaseBrowser();

      // מעלים מדיה קודם — אם נכשל, הטופס נשאר מלא
      let { imageKey, videoKey, posterKey } = edit;
      if (edit.pendingImage) {
        const r = await uploadBlob("image", edit.pendingImage, store.id);
        if ("error" in r) {
          showToast(r.error);
          return;
        }
        imageKey = r.key;
        videoKey = null;
        posterKey = null;
      }
      if (edit.pendingVideo) {
        const r = await uploadBlob("video", edit.pendingVideo, store.id);
        if ("error" in r) {
          showToast(r.error);
          return;
        }
        videoKey = r.key;
        imageKey = null;
        if (edit.pendingPoster) {
          const pr = await uploadBlob("poster", edit.pendingPoster, store.id);
          if (!("error" in pr)) posterKey = pr.key;
        }
      }

      // מלאי לכל צבע: לפי הרשימה הסופית (מנוקה, בלי כפולים), הספירה של
      // השדה הראשון בכל שם. הסכום נשמר גם ב-stock — הדוכן והחמ"ל קוראים אותו.
      const stockByOption =
        edit.trackStock && edit.perOption && optionValues.length
          ? buildOptionStock(
              optionValues,
              Object.fromEntries(
                optionValues.map((o) => [o, edit.optionCounts[edit.optionList.findIndex((v) => v.trim() === o)] ?? 0])
              )
            )
          : null;
      const row: Record<string, unknown> = {
        name: edit.name.trim() || "מוצר",
        description: edit.description.trim() || null,
        price: parsePrice(edit.price) ?? 0,
        track_stock: edit.trackStock,
        option_label: optionValues.length ? (edit.optionKind === "size" ? "מידה" : "צבע") : null,
        options: optionValues.length ? optionValues : null,
        categories: edit.categories.length ? edit.categories : null,
        // הישנה ממשיכה להתעדכן — קוד שעוד קורא אותה רואה את הראשונה
        category: edit.categories[0] ?? null,
        badge: edit.badge,
        featured: edit.featured,
        is_mystery: edit.isMystery,
        drop_at: edit.dropOn ? israelInputToIso(edit.dropInput) : null,
        deal: dealFromEdit(edit),
        option_stock: stockByOption ? stockByOption.map : null,
        stock: stockByOption ? stockByOption.total : Math.max(0, edit.stock),
        is_visible: edit.isVisible,
        image_key: imageKey,
        video_key: videoKey,
        poster_key: posterKey,
        extra_images: edit.extraImages.length ? edit.extraImages : null,
      };

      /* מוצר חדש מקבל מזהה כבר בטלפון. אם השמירה הצליחה והתשובה אבדה בדרך,
         לחיצה שנייה מעדכנת את אותו מוצר ולא יוצרת עוד אחד. */
      if (!edit.id) newId.current ??= newUuid();
      const write = async (r: Record<string, unknown>): Promise<{ error: { code?: string; message: string } | null }> => {
        if (edit.id) return supa.from("products").update(r).eq("id", edit.id);
        const made = await supa.from("products").insert({ ...r, id: newId.current, store_id: store.id });
        return made.error?.code === "23505" ? supa.from("products").update(r).eq("id", newId.current!) : made;
      };

      let { error } = await write(row);
      /* הירידה למטה היא רק למסד שחסרה בו עמודה. בתקלת רשת עוצרים כאן:
         ניסיון נוסף היה שומר בלי הקטגוריות או ההנחה, ולא אומר. */
      if (error && !missingInDb(error)) {
        console.error("[products] save:", error.message);
        showToast("השמירה לא הצליחה. מה שכתבתם נשאר כאן, אפשר לנסות שוב");
        return;
      }
      if (error && /extra_images/.test(error.message)) {
        // 0079 עוד לא בדאטהבייס: שומרים בלי התמונות הנוספות, ואומרים
        delete row.extra_images;
        ({ error } = await write(row));
        if (!error && edit.extraImages.length) showToast("התמונות הנוספות לא נשמרו כרגע. השאר נשמר");
      }
      if (error && "option_stock" in row) {
        // 0065 עוד לא בדאטהבייס: מלאי לכל צבע לא נשמר בשקט כאחד
        if (row.option_stock) {
          showToast("מלאי לכל צבע לא זמין כרגע. אפשר לבחור \"אחד לכולם\" ולשמור");
          return;
        }
        delete row.option_stock;
        ({ error } = await write(row));
      }
      if (error) {
        // 0064 עוד לא בדאטהבייס. מבצע שנבחר לא נעלם בשקט — אומרים.
        if (row.deal) {
          showToast("מבצעים לא זמינים כרגע. אפשר לבחור \"בלי מבצע\" ולשמור");
          return;
        }
        delete row.deal;
        ({ error } = await write(row));
      }
      if (error) {
        // 0056 עוד לא בדאטהבייס. דרופ אסור לאבד בשקט — מוצר שאמור להיות
        // נעול היה נפתח מיד. אז עוצרים ואומרים.
        if (edit.dropOn) {
          showToast("דרופ לא זמין כרגע. אפשר לבחור \"כבר עכשיו\" ולשמור");
          return;
        }
        const { is_mystery: _m, drop_at: _d, ...noDrops } = row;
        ({ error } = await write(noDrops));
      }
      if (error) {
        // עמודה חדשה שאולי עוד לא בפרודקשן — שומרים בלעדיה במקום להפיל
        // את כל השמירה (אותו דפוס כמו בקריאות הציבוריות)
        const { featured: _f, is_mystery: _m2, drop_at: _d2, ...noFeatured } = row;
        ({ error } = await write(noFeatured));
      }
      if (error) {
        const { categories: _cs, featured: _f2, is_mystery: _m3, drop_at: _d3, ...noCats } = row;
        ({ error } = await write(noCats));
        if (error) {
          const { category: _c, ...noCategory } = noCats;
          ({ error } = await write(noCategory));
        }
      }
      if (error) {
        showToast("השמירה לא הצליחה. אפשר לנסות שוב");
        return;
      }

      localStorage.removeItem(draftKey(edit.id));
      // המוצר הראשון לא מקבל טוסט קטן שנעלם אחרי שתי שניות. זה השלב שבו
      // הדוכן הופך לדבר אמיתי שאפשר לשלוח, ואומרים את זה בגדול ומיד.
      const isFirst = !edit.id && products.length === 0;
      if (isFirst) setCelebrate(true);
      else if (!edit.id && store?.activated_at && !(edit.trackStock && edit.stock === 0) && shareOfferDue(store.id)) setJustAdded({ name: edit.name.trim(), price: edit.price });
      else showToast(edit.trackStock && edit.stock === 0 ? "המוצר סומן כאזל" : edit.id ? "המוצר עודכן" : "המוצר נוסף לדוכן");
      setEdit(null);
      refresh();
      refreshStorePage();
      kupaCheck(); // אולי אות חדש (מוצר ראשון, תמונה, חמישה מוצרים)
    } finally {
      setBusy(false);
    }
  }

  async function softDelete() {
    if (!edit?.id) return;
    const supa = supabaseBrowser();
    const { error } = await supa.from("products").update({ deleted_at: new Date().toISOString() }).eq("id", edit.id);
    if (error) {
      // הטיוטה נשארת: המוצר לא נמחק
      showToast("המחיקה לא הצליחה. אפשר לנסות שוב");
      return;
    }
    localStorage.removeItem(draftKey(edit.id));
    setEdit(null);
    showToast("המוצר נמחק, אפשר לשחזר תוך 30 יום");
    refresh();
    refreshStorePage();
    loadDeleted();
  }

  /* ---------- שכפול ---------- */
  async function duplicateProduct() {
    if (!edit?.id || !store) return;
    const src = products.find((p) => p.id === edit.id);
    if (!src) return;
    const supa = supabaseBrowser();
    // מפתחות המדיה משותפים — אף פעם לא מוחקים אובייקטים מ-R2, אז שיתוף בטוח
    const { error } = await supa.from("products").insert({
      store_id: store.id,
      name: `${src.name} (עותק)`.slice(0, 40),
      description: src.description,
      price: src.price,
      track_stock: src.track_stock,
      option_label: src.option_label,
      options: src.options,
      ...(src.category != null ? { category: src.category } : {}),
      ...(src.categories?.length ? { categories: src.categories } : {}),
      badge: src.badge,
      ...(src.featured ? { featured: true } : {}),
      ...(src.is_mystery ? { is_mystery: true } : {}),
      // דרופ שעוד לא נפתח עובר לעותק; דרופ שעבר — לא (העותק פשוט פתוח)
      ...(isUpcoming(src.drop_at, Date.now()) ? { drop_at: src.drop_at } : {}),
      ...(src.deal ? { deal: src.deal } : {}),
      ...(src.option_stock ? { option_stock: src.option_stock } : {}),
      stock: src.stock,
      is_visible: src.is_visible,
      image_key: src.image_key,
      video_key: src.video_key,
      poster_key: src.poster_key,
      ...(src.extra_images?.length ? { extra_images: src.extra_images } : {}),
      sort_order: src.sort_order + 1,
    });
    if (error) {
      showToast("השכפול לא הצליח. אפשר לנסות שוב");
      return;
    }
    setEdit(null);
    showToast("נוצר עותק של המוצר");
    refresh();
    refreshStorePage();
  }

  /* ---------- סידור ----------
     הסדר החדש נשמר פעם אחת, ב"שמירה" של מצב הסידור (sort-list.tsx) —
     רק השורות שהמקום שלהן השתנה. */
  async function saveOrder(ids: string[]) {
    const supa = supabaseBrowser();
    const byId = new Map(products.map((p) => [p.id, p]));
    const next = ids.map((id) => byId.get(id)!).filter(Boolean);
    setProducts(next); // אופטימי
    const results = await Promise.all(
      next.map((prod, i) =>
        prod.sort_order !== i ? supa.from("products").update({ sort_order: i }).eq("id", prod.id) : null
      )
    );
    setSorting(false);
    if (results.some((r) => r?.error)) showToast("חלק מהסדר לא נשמר. אפשר לנסות שוב");
    else if (next.some((p, i) => p.sort_order !== i)) showToast("הסדר נשמר. ככה זה מופיע בדוכן");
    refresh();
    refreshStorePage();
  }

  /* ---------- שחזור ---------- */
  const [deleted, setDeleted] = useState<Product[]>([]);
  const [deletedOpen, setDeletedOpen] = useState(false);

  const loadDeleted = useCallback(async () => {
    if (!store) return;
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const supa = supabaseBrowser();
    const { data } = await supa
      .from("products")
      .select("*")
      .eq("store_id", store.id)
      .not("deleted_at", "is", null)
      .gte("deleted_at", since)
      .order("deleted_at", { ascending: false });
    setDeleted((data as Product[]) ?? []);
  }, [store]);

  useEffect(() => {
    loadDeleted();
  }, [loadDeleted]);

  async function restore(p: Product) {
    const supa = supabaseBrowser();
    const { error } = await supa.from("products").update({ deleted_at: null }).eq("id", p.id);
    if (error) {
      showToast("השחזור לא הצליח. אפשר לנסות שוב");
      return;
    }
    showToast("המוצר חזר לדוכן");
    refresh();
    refreshStorePage();
    loadDeleted();
  }

  // כמה מוצרים (גלויים) יש בכל קטגוריה — כמו בדוכן עצמו, שמציג רק קטגוריה שיש בה מוצר
  const catCount = new Map<string, number>();
  for (const p of products) {
    if (p.is_visible === false) continue;
    for (const c of productCats(p)) catCount.set(c, (catCount.get(c) ?? 0) + 1);
  }
  const emptyCats = (store?.categories ?? []).filter((c) => !catCount.get(c));

  if (loading) return <div className="p-6 text-sm text-[var(--muted)]">רגע…</div>;
  if (!store) return null;

  return (
    <div>
      <header className="bg-[var(--canvas)] px-gutter pt-6 pb-4 border-b border-[var(--line)]">
        <h1 className="text-[20px] font-bold">המוצרים שלי</h1>
        <p className="text-[13px] text-[var(--muted)] mt-0.5">
          {products.length === 1 ? "מוצר אחד" : `${products.length} מוצרים`}
        </p>
      </header>

      <div className="px-gutter pt-5 pb-8 flex flex-col gap-5">
        {designOpen && store && (
          <CategoryDesigner
            store={store}
            onClose={() => setDesignOpen(false)}
            onSaved={(patch) => {
              setStore({ ...store, ...patch });
              setDesignOpen(false);
              showToast("עיצוב הקטגוריות נשמר");
            }}
          />
        )}

        {/* דוכן ריק זה לא מסך שגיאה — זו הזמנה. מרינה: "משעמם ולא מזמין".
            עכשיו: הדוכן מצויר, שאלה אחת ("מה נמכור היום?"), כפתור גדול לצלם,
            ורעיונות שלוחצים עליהם — הטופס נפתח עם השם והמחיר כבר כתובים. */}
        {products.length === 0 && (
          <section className="flex flex-col items-center text-center gap-3 pt-2 pb-6" data-testid="products-empty">
            {/* הדוכן המלא, לא רק הדלפק (באייפון הגג נחתך) */}
            <HomeStall name={store?.display_name ?? "הדוכן שלי"} empty className="w-full max-w-[230px] block" />
            <h2 className="text-[22px] font-black leading-tight">מה נמכור היום?</h2>
            <p className="text-[13.5px] text-[var(--muted)] leading-relaxed">מצלמים, כותבים שם ומחיר, וזהו.</p>
            <button
              onClick={() => openEditor(null)}
              data-testid="products-empty-add"
              className="w-full flex items-center justify-center gap-2 bg-[var(--ink)] text-white py-3.5 text-[15px] font-bold mt-1"
            >
              <Icon name="camera" size={20} tone="var(--lavender)" />
              לצלם מוצר ראשון
            </button>
            {/* מרינה, 11.2026: "כל המסכים האלו מאוד עמוסים". כפתור אחד גדול;
                העלאה של כמה תמונות היא קישור קטן, והסרטון שורה אחת למטה. */}
            <button
              onClick={() => bulkRef.current?.click()}
              data-testid="bulk-open-empty"
              className="min-h-11 text-[13.5px] underline flex items-center justify-center gap-1.5"
            >
              <Icon name="gallery" size={16} /> יש לי כמה תמונות
            </button>
            {/* "או מתחילים מרעיון" הוסר: מרינה, 11.2026: "לא צריך" */}
            {/* מרינה, 11.2026: סרטון "איך מוסיפים מוצרים ואיזה אופציות יש" */}
            <ExplainerVideo which="products" compact className="mt-1" />
          </section>
        )}
        {/* מוצרים בלי תמונה ובלי סרטון. מרינה, 11.2026 ("תתחיל הכל", סבב 3 סעיף 3):
            60 מוצרים כאלה באתר. מוצר עם תמונה נמכר יותר, אז כרטיס אחד קטן,
            וכפתור שפותח את הראשון מהם. */}
        {!sorting && (() => {
          const bare = products.filter((p) => !p.image_key && !p.video_key && p.is_visible !== false);
          if (!bare.length) return null;
          return (
            <section className="bg-[var(--warn-bg)] border border-[var(--warn-line)] p-3.5 flex items-center gap-3" data-testid="no-photo-card">
              <span className="flex-1 min-w-0 text-[13px] leading-snug">
                <b>{bare.length === 1 ? "מוצר אחד בלי תמונה" : `${bare.length} מוצרים בלי תמונה`}.</b>{" "}
                מוצר עם תמונה נמכר יותר.
              </span>
              <button
                onClick={() => openEditor(bare[0])}
                className="shrink-0 bg-[var(--ink)] text-white px-3.5 min-h-10 text-[12.5px] font-bold"
                data-testid="no-photo-fix"
              >
                להוסיף תמונה
              </button>
            </section>
          );
        })()}
        {/* מעל הרשימה: כותרת קטנה ו"לשנות סדר". החצים ▲▼ מופיעים רק במצב
            סידור — בשאר הזמן השורה נקייה: תמונה, שם, מחיר, ומה שחשוב לדעת. */}
        {products.length > 1 && !sorting && (
          <div className="flex items-center justify-between -mb-1 px-0.5">
            <span className="text-[13px] font-bold text-[var(--ink)]">המוצרים בדוכן</span>
            <button
              onClick={() => setSorting((v) => !v)}
              data-testid="sort-toggle"
              aria-pressed={sorting}
              className="min-h-11 px-1 text-[13px] font-medium text-[var(--muted)]"
            >
              ↕ לשנות סדר
            </button>
          </div>
        )}
        {/* מבצעי השבוע (0089): מסך משלהם, app/dashboard/week */}
        {products.length > 0 && !sorting && (
          <a href="/dashboard/week" data-testid="products-week-link" className="fx-press flex items-center gap-3 border-y border-[var(--line)] py-3 px-0.5">
            <Icon name="sparkle" size={22} />
            <span className="flex-1 min-w-0">
              <span className="block text-[14px] font-bold">מבצעי השבוע</span>
              <span className="block text-[12.5px] text-[var(--muted)]" data-testid="products-week-state">
                {store.week_on
                  ? (() => { const n = products.filter((p) => p.in_week).length; return n === 0 ? "דלוק, ועוד אין מוצרים" : n === 1 ? "מוצר אחד במבצע עכשיו" : `${n} מוצרים במבצע עכשיו`; })()
                  : "בוחרים מוצרים ומחיר מיוחד לשבוע"}
              </span>
            </span>
            <span aria-hidden className="text-[var(--muted)]">←</span>
          </a>
        )}
        {products.length >= 6 && !sorting && (
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              aria-label="חיפוש מוצר"
              placeholder="חיפוש מוצר"
              className="w-full border border-[var(--line)] px-3 py-2.5 pr-10 text-[14px]"
              data-testid="product-search"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden>
              <Icon name="search" size={17} tone="none" />
            </span>
          </div>
        )}
        {sorting && (
          <SortList products={products} onDone={saveOrder} onCancel={() => setSorting(false)} />
        )}
        {!sorting && q.trim() && !products.some((p) => matchesQuery(p, q)) && (
          <p className="text-center text-[14px] text-[var(--muted)] py-6" data-testid="product-search-empty">
            אין מוצר כזה. אפשר לחפש לפי שם, תיאור או קטגוריה.
          </p>
        )}
        {!sorting && products.filter((p) => !q.trim() || matchesQuery(p, q)).map((p) => {
          const out = p.track_stock && p.stock === 0;
          const hidden = p.is_visible === false;
          const img = mediaUrl(p.poster_key) ?? mediaUrl(p.image_key);
          const cats = productCats(p);
          const low = p.track_stock && !out && p.stock <= 2;
          const upcoming = isUpcoming(p.drop_at, Date.now());
          return (
            <div
              key={p.id}
              onClick={() => openEditor(p)}
              data-testid="product-row"
              className={`bg-white border border-[var(--line)] p-4 flex gap-4 items-center text-right max-[340px]:p-3 max-[340px]:gap-2.5 cursor-pointer ${out || hidden ? "opacity-60" : ""}`}
            >
              <div className="w-[72px] h-[72px] max-[340px]:w-12 max-[340px]:h-12 shrink-0 bg-[var(--canvas)] flex items-center justify-center text-3xl overflow-hidden relative">
                {img ? (
                  <img src={img} alt="" className="w-full h-full object-cover" />
                ) : (
                  /* בלי תמונה: ריבוע ריק לא אמר כלום. מוצר עם תמונה נמכר הרבה יותר */
                  <span className="w-full h-full flex flex-col items-center justify-center gap-0.5 bg-[var(--warn-bg)] text-[var(--warn-ink)]" data-testid="row-no-photo">
                    <Icon name="camera" size={20} tone="none" />
                    <span className="text-[10.5px] font-bold leading-none">להוסיף תמונה</span>
                  </span>
                )}
                {p.video_key && (
                  <span className="absolute bottom-0.5 left-1 text-[9px] bg-black/60 text-white px-1">וידאו</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-bold leading-snug flex items-center gap-1.5 min-w-0">
                  {p.featured && <span aria-label="מומלץ" title="מומלץ" className="text-[var(--warn-ink)] shrink-0">★</span>}
                  <span className="truncate">{p.name}</span>
                </div>
                <div className="text-[14px] text-[var(--ink)] mt-0.5">
                  {priceText(p.price)}
                  {/* כמה נשאר, תמיד ולא רק כשנגמר (12.2026: "שלא חסר משהו") */}
                  {p.track_stock && !out && !low && (
                    <span className="text-[12.5px] text-[var(--muted)]" data-testid="row-stock"> · {p.stock} במלאי</span>
                  )}
                </div>
                {/* שתי שורות נפרדות, כדי שיהיה ברור מה זה מה (מרינה: "מה מציגים
                    מה רואים"): קודם מצב המוצר בתגיות באותו גודל בדיוק, ואז
                    הקטגוריות כטקסט — לא עוד תגית שנראית כמו מצב. */}
                {(out || hidden || low || upcoming || !!p.is_mystery || dealActive(p.price, p.deal)) && (
                  <div className="flex gap-1.5 items-center mt-2 flex-wrap" data-testid="row-status">
                    {out && <span className={`${CHIP} bg-[var(--danger-bg)] text-[var(--danger)] font-bold`}>אזל</span>}
                    {upcoming && (
                      <span className={`${CHIP} bg-[var(--ink)] text-white font-bold`} data-testid="row-drop">
                        <Icon name="hourglass" size={13} tone="transparent" />
                        {/* טקסט אחד בתוך span: ב-inline-flex כל קטע טקסט הופך לפריט נפרד,
                            והשבירה לשורות מערבבת את הסדר */}
                        <span>
                          נפתח ב-<bdi>{dropShort(p.drop_at!).date}</bdi> · <bdi>{dropShort(p.drop_at!).time}</bdi>
                        </span>
                      </span>
                    )}
                    {dealActive(p.price, p.deal) && (
                      <span className={`${CHIP} bg-[var(--warn-bg)] text-[var(--warn-ink)] font-bold`} data-testid="row-deal">
                        {p.deal!.type === "sale" ? dealLabel(p.deal!) : `מבצע ${dealLabel(p.deal!)}`}
                      </span>
                    )}
                    {p.is_mystery && (
                      <span className={`${CHIP} bg-[var(--canvas)] text-[var(--ink)]`} data-testid="row-mystery">
                        <Icon name="gift" size={13} tone="transparent" />
                        שקית הפתעה
                      </span>
                    )}
                    {low && (
                      <span className={`${CHIP} bg-[var(--warn-bg)] text-[var(--warn-ink)]`}>
                        {p.stock === 1 ? "נשאר אחרון" : `נשארו ${p.stock}`}
                      </span>
                    )}
                    {hidden && <span className={`${CHIP} bg-[var(--sub)] text-[var(--muted)]`}>מוסתר מהקונים</span>}
                  </div>
                )}
                {!!store.categories?.length &&
                  (cats.length ? (
                    <div className="text-[12.5px] text-[var(--muted)] mt-1.5 leading-snug" data-testid="row-cats">
                      קטגוריה: <span className="text-[var(--ink)]">{cats.join(" · ")}</span>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusCats(true);
                        openEditor(p);
                      }}
                      data-testid="row-add-category"
                      className="mt-1.5 text-[12.5px] text-[var(--warn-ink)] font-medium underline min-h-8"
                    >
                      + קטגוריה
                    </button>
                  ))}
              </div>
              {(
                /* כמו בשורות של "הדוכן שלי": החץ אומר שלוחצים ונכנסים */
                <Chevron className="text-[var(--faint)]" size={18} />
              )}
            </div>
          );
        })}

        {/* ── קטגוריות של החנות (אחרי הרשימה: זה סידור, לא העבודה העיקרית) ──
            המוכרת מגדירה כאן רשימה משלה (נידו, מים, קרח...), מתייגת
            מוצרים בעורך, והקונות מקבלות צ'יפים לסינון בדף החנות.
            רק כשיש מה לסנן: עם מוצר אחד או שניים זה עוד דבר להבין (מרינה,
            10.2026: "עמוס"). מי שכבר הגדירה קטגוריות רואה אותן תמיד. */}
        {/* במצב סידור — רק הרשימה, בלי הקטגוריות מעליה */}
        {!sorting && (products.length >= 4 || (store?.categories?.length ?? 0) > 0) && (
          <div className="border-t border-[var(--line)] pt-5 mt-2 mb-2" data-testid="categories-box">
            <div className="text-[14px] font-bold mb-1">קטגוריות בדוכן</div>
            <p className="text-[12px] text-[var(--faint)] leading-relaxed mb-4">
              הקונים יוכלו לסנן את הדוכן לפי קטגוריות. אחרי שמוסיפים קטגוריה, בוחרים אותה בעריכה של כל מוצר.
            </p>
            {/* סידור: הרשימה נפתחת במקום הצ'יפים, עד "שמירה" או "ביטול" */}
            {catSorting && (
              <CategorySort
                categories={store?.categories ?? []}
                counts={catCount}
                onCancel={() => setCatSorting(false)}
                onDone={async (next) => {
                  if (await saveCategories(next)) {
                    setCatSorting(false);
                    showToast("סדר הקטגוריות נשמר");
                  }
                }}
              />
            )}
            <div className={catSorting ? "hidden" : "flex gap-2 flex-wrap"}>
              {(store?.categories ?? []).map((c) => (
                <span
                  key={c}
                  data-testid="category-chip"
                  className={`inline-flex items-center gap-1 border px-2.5 py-1.5 text-[12.5px] ${
                    (catCount.get(c) ?? 0) > 0 ? "border-[var(--line)] bg-[var(--canvas)]" : "border-dashed border-[var(--line)] bg-white text-[var(--muted)]"
                  }`}
                >
                  {c}
                  <span className="text-[11px] text-[var(--muted)]">· {catCount.get(c) ?? 0}</span>
                  <button
                    onClick={() => saveCategories((store?.categories ?? []).filter((x) => x !== c))}
                    aria-label={`הסרת הקטגוריה ${c}`}
                    className="text-[var(--muted)] text-[14px] leading-none"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCategory()}
                onBlur={addCategory}
                placeholder={(store?.categories?.length ?? 0) === 0 ? "למשל: נידו, מים, קרח" : "+ עוד קטגוריה"}
                aria-label="קטגוריה חדשה"
                maxLength={20}
                className="flex-1 min-w-28 border border-dashed border-[#D3D5DC] px-2.5 py-1.5 text-[12.5px]"
              />
            </div>
            {/* קטגוריה מופיעה בדוכן רק כשיש בה מוצר. בלי ההסבר הזה הגדירו
                קטגוריות, לא ראו אותן בדוכן, ולא הבינו למה. */}
            {!catSorting && emptyCats.length > 0 && (
              <div data-testid="categories-hint" className="mt-4 bg-[var(--warn-bg)] text-[var(--warn-ink)] px-3.5 py-3 text-[12.5px] leading-relaxed">
                <div className="font-bold mb-0.5">
                  {emptyCats.length === (store?.categories?.length ?? 0)
                    ? "הקטגוריות עוד לא מופיעות בדוכן"
                    : `${emptyCats.join(", ")} ${emptyCats.length === 1 ? "עוד ריקה, ולכן לא מופיעה" : "עוד ריקות, ולכן לא מופיעות"} בדוכן`}
                </div>
                קטגוריה מופיעה לקונים רק כשיש בה מוצר. כדי לשייך: לוחצים על מוצר ברשימה למטה, בוחרים לו קטגוריה, ושומרים.
              </div>
            )}
            {/* שורות שקטות בתחתית הכרטיס, כמו השורות ב"הדוכן שלי".
                הסדר כאן הוא הסדר שבו הקטגוריות מופיעות לקונים. בקשה של בעלת
                דוכן לקראת חנוכה: להעלות קטגוריה לראש בלי למחוק את כל השאר. */}
            {!catSorting && (store?.categories?.length ?? 0) > 0 && (
              <div className="mt-4 border-t border-[var(--line)]">
                {(store?.categories?.length ?? 0) > 1 && (
                  <button
                    onClick={() => setCatSorting(true)}
                    data-testid="open-category-sort"
                    className="w-full min-h-12 flex items-center justify-between text-[13px] font-medium text-[var(--ink)] border-b border-[var(--line)]"
                  >
                    <span>שינוי סדר הקטגוריות</span>
                    <Chevron className="text-[var(--muted)]" />
                  </button>
                )}
                <button
                  onClick={() => setDesignOpen(true)}
                  data-testid="open-category-designer"
                  className="w-full min-h-12 -mb-2 flex items-center justify-between text-[13px] font-medium text-[var(--ink)]"
                >
                  <span>עיצוב הקטגוריות</span>
                  <Chevron className="text-[var(--muted)]" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* אותו סרטון גם כשכבר יש מוצרים: מבצע, שקית הפתעה ודרופ מתגלים
            רק אחרי המוצר הראשון */}
        {products.length > 0 && <ExplainerVideo which="products" compact />}

        {deleted.length > 0 && (
          <button
            onClick={() => setDeletedOpen(true)}
            className="text-center text-xs text-[var(--muted)] underline py-2"
          >
            מוצרים שנמחקו ({deleted.length}), אפשר לשחזר תוך 30 יום
          </button>
        )}
      </div>

      {/* היה עיגול "+" בלי מילה, וקל היה לפספס אותו לגמרי.
          כשהדוכן ריק יש כבר כפתור גדול באמצע המסך — אין צורך בשניים */}
      {products.length > 0 && !sorting && (
        <Dock>
        <div data-bottom-bar className="bg-[var(--canvas)] border-t border-[var(--line)] px-gutter py-2.5 flex gap-2">
          <button
            onClick={() => openEditor(null)}
            aria-label="מוצר חדש"
            className="flex-1 h-12 bg-[var(--ink)] text-white text-[15px] font-bold flex items-center justify-center gap-2"
          >
            <Icon name="plus" size={18} /> מוצר חדש
          </button>
          {/* כמה תמונות מהגלריה = כמה מוצרים, כל אחד עם שם ומחיר */}
          <button
            onClick={() => bulkRef.current?.click()}
            data-testid="bulk-open"
            className="h-12 px-3.5 bg-white border-[1.5px] border-[var(--ink)] text-[13.5px] font-bold flex items-center justify-center gap-1.5"
          >
            <Icon name="gallery" size={17} /> כמה בבת אחת
          </button>
        </div>
        </Dock>
      )}
      <input
        ref={bulkRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="bulk-input"
        onChange={(e) => {
          const fs = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (fs.length) setBulkFiles(fs);
        }}
      />
      {bulkFiles && store && (
        <BulkAdd
          storeId={store.id}
          startOrder={products.length}
          files={bulkFiles}
          onClose={() => setBulkFiles(null)}
          onSaved={(n) => {
            showToast(n === 1 ? "המוצר נוסף לדוכן" : `${n} מוצרים נוספו לדוכן`);
            refresh();
            refreshStorePage();
            kupaCheck();
          }}
        />
      )}

      {/* editor sheet */}
      {edit && (
        <>
          <div className="fixed inset-0 bg-black/45 z-40" onClick={closeEditor} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={edit.id ? "עריכת מוצר" : "מוצר חדש"}
            className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-50 bg-white max-h-[90%] flex flex-col"
          >
          {/* הכותרת והאיקס מחוץ לאזור הגלילה: תמיד למעלה, לא נגללים החוצה */}
          <div className="px-gutter pt-3 pb-2 shrink-0 border-b border-[var(--line)]">
            <div className="w-9 h-1 bg-black/15 mx-auto mb-2.5" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">{edit.id ? "עריכת מוצר" : "מוצר חדש"}</h2>
              <CloseX onClick={closeEditor} testid="editor-close" />
            </div>
          </div>
          <div className="px-gutter pt-4 overflow-y-auto overscroll-contain" data-editor-scroll>

            {/* מרינה, 10.2026: "להוסיף תמונה / להוסיף מוצר — איזה בלאגן. תחשוב
                כמו ילדה בת 9". היו כאן 13 חלקים בגלילה אחת. עכשיו: תמונה, שם,
                מחיר וכמה יש — וכל השאר מקופל תחת "עוד אפשרויות". */}
            {!edit.previewUrl ? (
              <button
                onClick={() => photoRef.current?.click()}
                data-testid="editor-photo"
                className="w-full bg-[var(--canvas)] border-[1.5px] border-dashed border-[var(--line)] flex flex-col items-center justify-center gap-2 mb-1"
                style={{ height: "13rem" }}
              >
                <Icon name="camera" size={40} />
                <span className="text-[15px] font-medium">להוסיף תמונה</span>
              </button>
            ) : (
              <div
                className="bg-[var(--canvas)] border-[1.5px] border-dashed border-[#D3D5DC] flex flex-col items-center justify-center overflow-hidden relative mb-1 touch-none select-none"
                style={{ height: "13rem" }}
                onPointerDown={onPosPointerDown}
                onPointerMove={onPosPointerMove}
                onPointerUp={onPosPointerUp}
                onPointerCancel={onPosPointerUp}
              >
                <button
                  onClick={() =>
                    setEdit((e) => e && {
                      ...e,
                      previewUrl: null, previewIsVideo: false,
                      pendingImage: null, pendingImageRaw: null, imagePos: { x: 50, y: 50 },
                      pendingVideo: null, pendingPoster: null,
                      imageKey: null, videoKey: null, posterKey: null,
                    })
                  }
                  aria-label="הסרת התמונה"
                  className="absolute top-1.5 left-1.5 bg-black/55 text-white w-8 h-8 text-sm z-10"
                >
                  ✕
                </button>
                {edit.previewIsVideo ? (
                  <video src={edit.previewUrl} muted loop playsInline autoPlay className="w-full h-full object-cover" />
                ) : (
                  <img
                    src={edit.previewUrl}
                    alt=""
                    className="w-full h-full pointer-events-none"
                    style={{ objectFit: "cover", objectPosition: `${edit.imagePos.x}% ${edit.imagePos.y}%` }}
                  />
                )}
              </div>
            )}
            {edit.previewUrl && !edit.previewIsVideo && edit.pendingImageRaw && (
              <p className="text-[12px] text-[var(--muted)] text-center mb-1">
                גוררים בתמונה כדי לבחור מה יופיע בריבוע
              </p>
            )}

            {/* בלי capture — אחרת הטלפון פותח מצלמה ישירות ואי אפשר לבחור
                תמונה שכבר צולמה. ראה ההערה הזהה במסך האונבורדינג. */}
            <input ref={photoRef} type="file" accept="image/*" hidden
              onChange={(e) => e.target.files?.[0] && onPhoto(e.target.files[0])} />
            <input ref={galleryRef} type="file" accept="video/*" hidden
              onChange={(e) => e.target.files?.[0] && onGalleryVideo(e.target.files[0])} />

            {/* סרטון — אפשרות משנית, שורה קטנה ולא שלושה כפתורים שווים */}
            <div className="flex items-center justify-center gap-1 text-[13px] text-[var(--muted)] mb-4">
              <span>אפשר גם סרטון:</span>
              <button onClick={openRecorder} className="underline text-[var(--ink)] px-1.5 min-h-11">לצלם</button>
              <span aria-hidden>·</span>
              <button onClick={() => galleryRef.current?.click()} className="underline text-[var(--ink)] px-1.5 min-h-11">מהגלריה</button>
            </div>

            {/* עוד תמונות (0079): מהצד, מקרוב, בצבע אחר. רק כשיש כבר תמונה ראשית */}
            {(edit.imageKey || edit.pendingImage || edit.previewUrl) && (
              <div className="mb-5" data-testid="extra-photos">
                <div className="text-[13px] font-medium mb-1.5">
                  עוד תמונות <span className="text-[var(--muted)] font-normal">(לא חובה, עד 4)</span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {edit.extraImages.map((k, i) => (
                    <div key={k} className="relative w-[72px] h-[72px] bg-[var(--sub)]">
                      <img src={mediaUrl(k) ?? ""} alt="" className="w-full h-full object-cover" />
                      <button
                        onClick={() => setEdit((cur) => cur && { ...cur, extraImages: cur.extraImages.filter((x) => x !== k) })}
                        aria-label={`להוריד את תמונה ${i + 2}`}
                        className="absolute top-0 left-0 w-7 h-7 bg-black/60 text-white flex items-center justify-center"
                        data-testid="extra-photo-remove"
                      >
                        <Icon name="close" size={14} tone="none" />
                      </button>
                    </div>
                  ))}
                  {edit.extraImages.length < 4 && (
                    <button
                      onClick={() => extraRef.current?.click()}
                      disabled={extraBusy}
                      className="w-[72px] h-[72px] bg-[var(--sub)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium disabled:opacity-60"
                      data-testid="extra-photo-add"
                    >
                      <Icon name="plus" size={18} tone="none" />
                      {extraBusy ? "מעלים…" : "תמונה"}
                    </button>
                  )}
                </div>
                <input ref={extraRef} type="file" accept="image/*" multiple hidden
                  data-testid="extra-photo-input"
                  onChange={(e) => onExtraPhotos(e.target.files)} />
              </div>
            )}

            <label htmlFor="ed-name" className="block text-[13px] font-medium mb-1.5">איך קוראים למוצר?</label>
            <input id="ed-name" value={edit.name} maxLength={40} aria-label="שם המוצר" placeholder="למשל: סקוויש אבוקדו"
              onChange={(e) => setEdit((s) => s && { ...s, name: e.target.value })}
              className="w-full border border-[var(--line)] px-3 py-3 text-[15px] mb-4" />
            {/* עזרה בתמחור: טווח מחירים של מוצרים דומים בדוכנים אחרים (/api/price-hint) */}
            <PriceHint name={edit.name} />

            <div className="flex gap-3 mb-4">
              <div className="flex-1">
                <label htmlFor="ed-price" className="block text-[13px] font-medium mb-1.5">כמה זה עולה?</label>
                <div className="relative">
                  <input id="ed-price" value={edit.price} type="text" inputMode="decimal" aria-label="מחיר" placeholder="15"
                    onChange={(e) => setEdit((s) => s && { ...s, price: typedPrice(e.target.value) })}
                    onBlur={() => { if (edit.price !== "" && Number(edit.price) === 0 && !freeOk) setFreeAsk(true); }}
                    className="w-full border border-[var(--line)] px-3 py-3 pl-8 text-[15px]" />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-[var(--muted)]" aria-hidden>₪</span>
                </div>
              </div>
              <div className="shrink-0">
                <div className="block text-[13px] font-medium mb-1.5">כמה יש לכם?</div>
                {edit.trackStock && edit.perOption && optionValues.length > 0 ? (
                  // מלאי לכל צבע: הסך הכל נספר לבד מהצבעים (למטה, ב"עוד אפשרויות")
                  <div className="h-[50px] flex flex-col items-center justify-center border border-dashed border-[var(--line)] px-3" data-testid="editor-stock-sum">
                    <span className="text-[16px] font-bold tabular-nums" data-testid="editor-stock">
                      {buildOptionStock(optionValues, Object.fromEntries(optionValues.map((o) => [o, edit.optionCounts[edit.optionList.findIndex((v) => v.trim() === o)] ?? 0]))).total}
                    </span>
                    <span className="text-[10.5px] text-[var(--muted)] -mt-0.5">{edit.optionKind === "color" ? "מכל הצבעים" : "מכל המידות"}</span>
                  </div>
                ) : edit.trackStock ? (
                  <div className="flex items-center border border-[var(--line)] h-[50px]">
                    <button onClick={() => setEdit((s) => s && { ...s, stock: Math.max(0, s.stock - 1) })}
                      aria-label="הורדה מהמלאי"
                      className="w-11 h-full text-[18px] text-[var(--ink)]">−</button>
                    <span className="min-w-8 text-center text-[16px] font-bold tabular-nums" data-testid="editor-stock">{edit.stock}</span>
                    <button onClick={() => setEdit((s) => s && { ...s, stock: s.stock + 1 })}
                      aria-label="הוספה למלאי"
                      className="w-11 h-full text-[18px] text-[var(--ink)]">+</button>
                  </div>
                ) : (
                  <div className="h-[50px] flex items-center text-[14px] text-[var(--muted)]" data-testid="editor-stock-unlimited">בלי הגבלה</div>
                )}
              </div>
            </div>
            {/* מוצר בחינם: שורה אחת לכל הרוחב, מתחת למחיר ולכמות */}
            {freeOk && edit.price !== "" && Number(edit.price) === 0 && (
              <p className="-mt-2 mb-4 text-[12.5px] font-bold text-[var(--ok-ink)]" data-testid="price-free-ok">
                ✓ בחינם. בדוכן יופיע &quot;בחינם&quot; במקום מחיר.
              </p>
            )}

            {/* "בחינם?" — חלון קטן באמצע המסך. מרינה, 12.2026: התיבה מתחת לשדה
                ישבה רק בחצי הרוחב ולא בגריד: "תיישר ותעשה פופ אפ" */}
            {freeAsk && (
              <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center px-gutter" role="dialog" aria-modal="true" aria-labelledby="free-title" data-testid="price-free-ask">
                <div className="w-full max-w-[320px] bg-white p-5 text-center">
                  <Icon name="gift" size={36} tone="var(--lavender)" className="mx-auto" />
                  <h3 id="free-title" className="text-[20px] font-black mt-2">בחינם?</h3>
                  <p className="text-[13.5px] text-[var(--muted)] leading-relaxed mt-1">
                    המחיר 0, אז בדוכן יופיע &quot;בחינם&quot; במקום מחיר.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setFreeOk(true); setFreeAsk(false); }}
                    className="mt-4 w-full min-h-12 bg-[var(--ink)] text-white text-[15px] font-bold"
                    data-testid="price-free-yes"
                  >
                    כן, בחינם
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEdit((s) => s && { ...s, price: "" });
                      setFreeAsk(false);
                      setTimeout(() => document.getElementById("ed-price")?.focus(), 50);
                    }}
                    className="mt-2 w-full min-h-12 border border-[var(--line)] bg-white text-[14px]"
                    data-testid="price-free-no"
                  >
                    לא, לתקן את המחיר
                  </button>
                </div>
              </div>
            )}

            {/* מה מותר למכור — שורה אחת, רק במוצר חדש */}
            {!edit.id && (
              <p className="text-[12px] text-[var(--muted)] mb-3 leading-relaxed">
                מוכרים צעצועים, תכשיטים ודברים שיצרתם. בלי דברים מסוכנים.{" "}
                <a href="/terms" target="_blank" className="underline">מה מותר?</a>
              </p>
            )}

            <button
              onClick={toggleMore}
              aria-expanded={moreOpen}
              data-testid="editor-more"
              className="w-full flex items-center justify-between border-t border-[var(--line)] py-3 min-h-11 text-[14px] font-medium"
            >
              <span>עוד אפשרויות</span>
              <span className="text-[12px] text-[var(--muted)] font-normal">
                {moreOpen ? "סגירה" : "תיאור, צבעים, מבצע ועוד"}
              </span>
            </button>
            <div hidden={!moreOpen} data-testid="editor-more-panel" className="pt-1">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-[12px] text-[var(--muted)]">תיאור קצר</label>
              {store.ai_enabled && (edit.pendingImage || edit.imageKey || edit.posterKey) && (
                <button data-testid="ai-describe" onClick={writeDescription} disabled={aiBusy}
                  className="text-[12px] text-[var(--ink)] border border-[var(--line)] px-2 py-1 disabled:opacity-50">
                  {aiBusy ? "כותבים…" : "לכתוב לי תיאור"}
                </button>
              )}
            </div>
            <textarea value={edit.description} maxLength={120} rows={2} placeholder={edit.isMystery ? "מה יכול להיות בפנים? למשל: 3 סקווישים מפתיעים" : "למשל: רך במיוחד, חוזר לאט"}
              onChange={(e) => setEdit((s) => s && { ...s, description: e.target.value })}
              className="w-full border border-[var(--line)] px-3 py-2.5 text-sm mb-5 resize-none" />
            <ContactNote text={`${edit.name} ${edit.description}`} className="-mt-3.5 mb-5" />

            {/* צבע ומידה: שני כפתורים נפרדים שמוציאים זה את זה, לא שדה טקסט
                לשם הקטגוריה. זה מה שמנע את הבאג הקודם: אין יותר שדה חופשי
                שאפשר לרשום בו בטעות צבע במקום השם. */}
            <div className="mb-2.5">
              <span className="text-[13px]">יש לזה כמה צבעים או מידות?</span>
            </div>
            <div className="flex gap-2 mb-5">
              {(["color", "size"] as const).map((kind) => {
                const on = edit.optionKind === kind;
                return (
                  <button
                    key={kind}
                    onClick={() =>
                      setEdit((s) => {
                        if (!s) return s;
                        const nextKind = s.optionKind === kind ? "none" : kind;
                        // מעבר בין צבע למידה, או כיבוי, מנקה את הרשימה —
                        // אחרת נשארים "צבעים" שמורים בתור מידות ולהפך
                        return nextKind === s.optionKind
                          ? s
                          : { ...s, optionKind: nextKind, optionList: [""], optionCounts: [1] };
                      })
                    }
                    aria-pressed={on}
                    aria-label={kind === "color" ? "יש לזה כמה צבעים" : "יש לזה כמה מידות"}
                    className={`flex-1 border-[1.5px] py-2.5 text-[13px] font-semibold ${
                      on ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white"
                    }`}
                  >
                    {kind === "color" ? "צבע" : "מידה"}
                  </button>
                );
              })}
            </div>

            {edit.optionKind !== "none" && (
              <>
                <label className="block text-[11.5px] text-[var(--faint)] mb-2">
                  {edit.optionKind === "color" ? "אילו צבעים הקונים יכולים לבחור?" : "אילו מידות הקונים יכולים לבחור?"}
                </label>
                <div className="flex flex-col gap-2.5 mb-3">
                  {edit.optionList.map((v, i) => (
                    <div key={i} className="flex gap-1.5">
                      <input
                        value={v}
                        placeholder={edit.optionKind === "color" ? `למשל: ${["ורוד", "לבן", "כחול"][i % 3]}` : `למשל: ${["S", "M", "L"][i % 3]}`}
                        aria-label={`${edit.optionKind === "color" ? "צבע" : "מידה"} ${i + 1}`}
                        onChange={(e) =>
                          setEdit((s) => {
                            if (!s) return s;
                            const list = [...s.optionList];
                            const counts = [...s.optionCounts];
                            // הדבקה של רשימה שלמה ("ורוד, כחול, צהוב" או
                            // שורות) מתפצלת לשדות — ככה מזינים 30 וריאציות
                            // בהדבקה אחת במקום שלושים הקלדות.
                            const parts = e.target.value.split(/[,\n]/).map((p) => p.trim().slice(0, 20));
                            if (parts.length > 1) {
                              const add = parts.filter(Boolean).slice(0, 30);
                              list.splice(i, 1, ...add);
                              counts.splice(i, 1, ...add.map((_, j) => (j === 0 ? counts[i] ?? 1 : 1)));
                            } else {
                              list[i] = e.target.value.slice(0, 20);
                            }
                            return { ...s, optionList: list.slice(0, 30), optionCounts: counts.slice(0, 30) };
                          })
                        }
                        className="flex-1 min-w-0 border border-[var(--line)] px-3 py-2.5 text-sm"
                      />
                      {/* כמה יש מהצבע הזה — ליד השם, באותה שורה */}
                      {edit.trackStock && edit.perOption && (
                        <div className="flex items-center border border-[var(--line)] shrink-0" data-testid="option-count">
                          <button
                            type="button"
                            onClick={() => setEdit((s) => s && { ...s, optionCounts: s.optionList.map((_, j) => (j === i ? Math.max(0, (s.optionCounts[j] ?? 0) - 1) : s.optionCounts[j] ?? 0)) })}
                            aria-label={`פחות ${v || `אפשרות ${i + 1}`}`}
                            className="w-9 h-full min-h-10 text-[16px]"
                          >
                            −
                          </button>
                          <span className={`min-w-6 text-center text-[14px] font-bold tabular-nums ${(edit.optionCounts[i] ?? 0) === 0 ? "text-[var(--danger)]" : ""}`}>
                            {edit.optionCounts[i] ?? 0}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEdit((s) => s && { ...s, optionCounts: s.optionList.map((_, j) => (j === i ? (s.optionCounts[j] ?? 0) + 1 : s.optionCounts[j] ?? 0)) })}
                            aria-label={`עוד ${v || `אפשרות ${i + 1}`}`}
                            className="w-9 h-full min-h-10 text-[16px]"
                          >
                            +
                          </button>
                        </div>
                      )}
                      {edit.optionList.length > 1 && (
                        <button
                          onClick={() =>
                            setEdit((s) => s && { ...s, optionList: s.optionList.filter((_, j) => j !== i), optionCounts: s.optionCounts.filter((_, j) => j !== i) })
                          }
                          aria-label={`הסרת ${edit.optionKind === "color" ? "צבע" : "מידה"} ${i + 1}`}
                          className="w-11 border border-[var(--line)] text-[var(--muted)] text-[15px]"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {edit.optionList.length < 30 && (
                  <button
                    onClick={() => setEdit((s) => s && { ...s, optionList: [...s.optionList, ""], optionCounts: [...s.optionCounts, 1] })}
                    className="w-full border border-dashed border-[#D3D5DC] py-2.5 text-[12.5px] text-[var(--muted)] mb-5"
                  >
                    + עוד {edit.optionKind === "color" ? "צבע" : "מידה"}
                  </button>
                )}
                {edit.trackStock && (
                  <div className="mb-5">
                    <Choice
                      value={edit.perOption}
                      onChange={(v) => setEdit((s) => s && { ...s, perOption: v, optionCounts: s.optionList.map((_, j) => s.optionCounts[j] ?? 0) })}
                      on={edit.optionKind === "color" ? "לכל צבע בנפרד" : "לכל מידה בנפרד"}
                      off="אחד לכולם"
                      label="כמה יש במלאי?"
                      testid="option-stock-choice"
                    />
                  </div>
                )}
              </>
            )}

            {/* קטגוריה — מתוך הרשימה שהמוכרת הגדירה למעלה. מוצר בלי
                קטגוריה תקין לגמרי; הצ'יפים בחנות פשוט לא יסננו אותו. */}
            {store && (
              <>
                <label id="editor-categories" className="block text-[12px] text-[var(--muted)] mb-2 scroll-mt-24">
                  {store.categories?.length
                    ? "באיזו קטגוריה המוצר יופיע בדוכן? (אפשר לבחור כמה)"
                    : "קטגוריה (לא חובה). הקונים יוכלו לסנן לפיה"}
                </label>
                <div className="flex gap-1.5 flex-wrap mb-5" role="group" aria-labelledby="editor-categories">
                  {(store.categories ?? []).map((c) => {
                    const on = edit.categories.includes(c);
                    return (
                      <button
                        key={c}
                        onClick={() =>
                          setEdit((s) =>
                            s && {
                              ...s,
                              categories: on
                                ? s.categories.filter((x) => x !== c)
                                : [...s.categories, c],
                            }
                          )
                        }
                        aria-pressed={on}
                        aria-label={`קטגוריה ${c}`}
                        className={`border-[1.5px] px-3 py-2 text-[12.5px] font-semibold ${
                          on ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                  {catDraft === null ? (
                    <button
                      onClick={() => setCatDraft("")}
                      data-testid="editor-new-category"
                      className="border-[1.5px] border-dashed border-[var(--line)] px-3 py-2 text-[12.5px] font-semibold text-[var(--muted)]"
                    >
                      + קטגוריה חדשה
                    </button>
                  ) : (
                    <span className="flex basis-full gap-1.5">
                      <input
                        autoFocus
                        value={catDraft}
                        onChange={(e) => setCatDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addCategoryFromEditor();
                          if (e.key === "Escape") setCatDraft(null);
                        }}
                        placeholder="למשל: צמידים"
                        aria-label="שם הקטגוריה החדשה"
                        maxLength={20}
                        className="flex-1 min-w-0 border-[1.5px] border-[var(--ink)] px-3 py-2 text-[13px]"
                      />
                      <button
                        onClick={addCategoryFromEditor}
                        data-testid="editor-new-category-add"
                        className="shrink-0 bg-[var(--ink)] text-white px-4 text-[12.5px] font-bold"
                      >
                        הוספה
                      </button>
                    </span>
                  )}
                </div>
              </>
            )}

            {/* מבצע (0064). שלוש אפשרויות שילדה מכירה מהסופר, ואחת "בלי".
                מה שייראה בדוכן מופיע מתחת, במילים, לפני ששומרים. */}
            <div id="editor-deal" className="mb-5" data-testid="editor-deal">
              <label className="block text-[12px] text-[var(--muted)] mb-2">מבצע (לא חובה)</label>
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="סוג מבצע">
                {([
                  ["none", "בלי"],
                  ["sale", "מחיר מבצע"],
                  ["free", "1+1"],
                  ["bundle", "2 במחיר"],
                ] as const).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={edit.dealKind === k}
                    data-testid={`deal-${k}`}
                    onClick={() => setEdit((s) => s && { ...s, dealKind: k })}
                    className={`border py-2 text-[12.5px] transition ${
                      edit.dealKind === k ? "border-[var(--ink)] bg-[var(--ink)] text-white font-bold" : "border-[var(--line)] bg-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {edit.dealKind === "sale" && (
                <div className="flex items-center gap-2 mt-2 text-[13px]">
                  <span>במבצע ב-</span>
                  <span className="flex items-center border border-[var(--line)] bg-white px-2">
                    <span className="text-[var(--muted)]">₪</span>
                    <input
                      value={edit.dealSalePrice}
                      onChange={(e) => setEdit((s) => s && { ...s, dealSalePrice: typedPrice(e.target.value) })}
                      inputMode="decimal"
                      aria-label="מחיר המבצע"
                      data-testid="deal-sale-price"
                      className="w-16 py-2 px-1 text-[14px] font-bold outline-none"
                    />
                  </span>
                  <span className="text-[var(--muted)]">במקום ₪{formatPrice(parsePrice(edit.price) ?? 0)}</span>
                </div>
              )}

              {edit.dealKind === "free" && (
                <div className="flex gap-1.5 mt-2" role="radiogroup" aria-label="כמה קונים כדי לקבל מתנה">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={edit.dealFreeBuy === n}
                      data-testid={`deal-free-${n}`}
                      onClick={() => setEdit((s) => s && { ...s, dealFreeBuy: n })}
                      className={`flex-1 border py-2 text-[13px] ${
                        edit.dealFreeBuy === n ? "border-[var(--ink)] bg-[var(--canvas)] font-bold" : "border-[var(--line)] bg-white"
                      }`}
                    >
                      {n}+1
                    </button>
                  ))}
                </div>
              )}

              {edit.dealKind === "bundle" && (
                <div className="flex items-center gap-2 mt-2 text-[13px] flex-wrap">
                  <span className="flex items-center border border-[var(--line)] bg-white">
                    <button
                      type="button"
                      aria-label="פחות"
                      onClick={() => setEdit((s) => s && { ...s, dealBundleQty: Math.max(2, s.dealBundleQty - 1) })}
                      className="w-8 h-9"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-bold" data-testid="deal-bundle-qty">{edit.dealBundleQty}</span>
                    <button
                      type="button"
                      aria-label="עוד"
                      onClick={() => setEdit((s) => s && { ...s, dealBundleQty: Math.min(10, s.dealBundleQty + 1) })}
                      className="w-8 h-9"
                    >
                      +
                    </button>
                  </span>
                  <span>ביחד ב-</span>
                  <span className="flex items-center border border-[var(--line)] bg-white px-2">
                    <span className="text-[var(--muted)]">₪</span>
                    <input
                      value={edit.dealBundlePrice}
                      onChange={(e) => setEdit((s) => s && { ...s, dealBundlePrice: typedPrice(e.target.value) })}
                      inputMode="decimal"
                      aria-label={`מחיר של ${edit.dealBundleQty} ביחד`}
                      data-testid="deal-bundle-price"
                      className="w-16 py-2 px-1 text-[14px] font-bold outline-none"
                    />
                  </span>
                </div>
              )}

              {/* ככה זה ייראה בדוכן — או מה עוד חסר */}
              {edit.dealKind !== "none" && (() => {
                const price = parsePrice(edit.price) ?? 0;
                const deal = dealFromEdit(edit);
                const problem = dealProblem(edit);
                if (problem && deal) return <p className="text-[12px] text-[var(--danger)] mt-1.5" data-testid="deal-problem">{problem}</p>;
                if (!deal || price <= 0) return null;
                return (
                  <p className="text-[12px] text-[var(--muted)] mt-1.5" data-testid="deal-preview">
                    בדוכן יופיע: <b className="text-[var(--ink)]">{dealLabel(deal)}</b> · {dealExplain(price, deal)}
                  </p>
                );
              })()}
            </div>

            {/* תגיות. רק שתיים לבחירה — השאר מחושבות מהמכירות ומהמלאי, וזה
                בכוונה: "הכי נמכר" שאפשר להדביק הוא מדבקה, לא הישג. */}
            <label className="block text-[12px] text-[var(--muted)] mb-2">תגית (לא חובה)</label>
            <div className="flex gap-2 mb-2">
              {PICKABLE.map((b) => (
                <button
                  key={b.key}
                  data-testid={`badge-${b.key}`}
                  aria-pressed={edit.badge === b.key}
                  onClick={() => setEdit((s) => s && { ...s, badge: s.badge === b.key ? null : b.key })}
                  className={`flex-1 border py-2 text-[12.5px] transition ${
                    edit.badge === b.key
                      ? "border-[var(--ink)] bg-[var(--ink)] text-white font-bold"
                      : "border-[var(--line)] bg-white"
                  }`}
                >
                  <Icon name={b.icon} size={14} tone="none" className="inline-block align-[-2px] ms-1" />
                  {b.label}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-[var(--faint)] mb-5 leading-relaxed">
              התגיות "הכי נמכר", "חדש" ו"אחרון במלאי" מופיעות לבד, לפי המכירות ולפי מה שנשאר.
            </p>

            {/* ⭐ מומלץ — חלק משלו בראש הדוכן, לא קטגוריה ולא תגית */}
            <button
              type="button"
              onClick={() => setEdit((s) => s && { ...s, featured: !s.featured })}
              aria-pressed={edit.featured}
              aria-label="מומלץ"
              data-testid="featured-toggle"
              className={`w-full flex items-center gap-3 border-2 px-3 py-3 mb-5 text-right ${
                edit.featured ? "border-[var(--ink)] bg-[var(--canvas)]" : "border-[var(--line)] bg-white"
              }`}
            >
              <span className="text-xl leading-none" aria-hidden>{edit.featured ? "★" : "☆"}</span>
              <span className="flex-1">
                <span className="block text-[13px] font-bold">מומלץ</span>
                <span className="block text-[11.5px] text-[var(--muted)] leading-snug">יופיע בחלק &quot;המומלצים&quot; בראש הדוכן</span>
              </span>
              <span className={`text-[11px] font-bold px-2 py-1 ${edit.featured ? "bg-[var(--ink)] text-white" : "text-[var(--muted)]"}`}>
                {edit.featured ? "כן" : "לא"}
              </span>
            </button>

            {/* 🎁 שקית הפתעה — הקונים לא יודעים מה בפנים */}
            <button
              type="button"
              onClick={() => setEdit((s) => s && { ...s, isMystery: !s.isMystery })}
              aria-pressed={edit.isMystery}
              aria-label="שקית הפתעה"
              data-testid="mystery-toggle"
              className={`w-full flex items-center gap-3 border-2 px-3 py-3 mb-5 text-right ${
                edit.isMystery ? "border-[var(--ink)] bg-[var(--canvas)]" : "border-[var(--line)] bg-white"
              }`}
            >
              <Icon name="gift" size={22} />
              <span className="flex-1">
                <span className="block text-[13px] font-bold">שקית הפתעה</span>
                <span className="block text-[11.5px] text-[var(--muted)] leading-snug">
                  {edit.isMystery
                    ? "הקונים לא יודעים מה בפנים. בתיאור כותבים מה יכול להיות, למשל: 3 סקווישים מפתיעים"
                    : "הקונים לא יודעים מה בפנים, וזה כל הכיף"}
                </span>
              </span>
              <span className={`text-[11px] font-bold px-2 py-1 ${edit.isMystery ? "bg-[var(--ink)] text-white" : "text-[var(--muted)]"}`}>
                {edit.isMystery ? "כן" : "לא"}
              </span>
            </button>

            {/* 🔥 דרופ — נפתח להזמנה בזמן קבוע, עם ספירה לאחור בדוכן */}
            <div id="editor-drop" className="pt-4 mb-5 border-t border-[var(--line)] scroll-mt-24">
              <div className="text-[13px] font-semibold mb-3">מתי אפשר להזמין?</div>
              <Choice
                value={!edit.dropOn}
                onChange={(v) =>
                  setEdit((s) => s && { ...s, dropOn: !v, dropInput: !v && !s.dropInput ? defaultDropInput() : s.dropInput })
                }
                on="כבר עכשיו"
                off="דרופ בשעה קבועה"
                label="מתי אפשר להזמין"
                testid="drop-choice"
              />
              {edit.dropOn && (
                <div className="mt-2.5">
                  <label htmlFor="drop-at" className="block text-[12px] text-[var(--muted)] mb-2">מתי נפתח להזמנה? (שעון ישראל)</label>
                  <input
                    id="drop-at"
                    type="datetime-local"
                    value={edit.dropInput}
                    min={toLocalInput(new Date().toISOString())}
                    onChange={(e) => setEdit((s) => s && { ...s, dropInput: e.target.value })}
                    data-testid="drop-at"
                    className="w-full border border-[var(--line)] px-3 py-2.5 text-[14px] bg-white"
                  />
                  {dropProblem(edit.dropInput) ? (
                    <p className="text-[12px] text-[var(--danger)] mt-1.5" data-testid="drop-problem">{dropProblem(edit.dropInput)}</p>
                  ) : (
                    <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed" data-testid="drop-help">
                      עד אז הקונים רואים את המוצר עם ספירה לאחור, ולא יכולים להזמין. נפתח{" "}
                      {dropWhen(israelInputToIso(edit.dropInput)!)}.
                    </p>
                  )}
                </div>
              )}
              {!edit.dropOn && (
                <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed">
                  דרופ = המוצר מופיע עם ספירה לאחור, ונפתח להזמנה בשעה שבוחרים. מושלם לטיקטוק.
                </p>
              )}
            </div>

            {/* רואים אותו? — עם הסבר מה זה "מוסתר", כדי שיהיה ברור שזה לא מחיקה */}
            <div className="pt-4 mb-5 border-t border-[var(--line)]">
              <div className="text-[13px] font-semibold mb-3">הקונים רואים אותו בדוכן?</div>
              <Choice
                value={edit.isVisible}
                onChange={(v) => setEdit((s) => s && { ...s, isVisible: v })}
                on="כן, מוצג"
                off="מוסתר"
                label="מוצג בדוכן"
                testid="visible-choice"
              />
              <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed" data-testid="visible-help">
                {edit.isVisible
                  ? "הקונים רואים את המוצר ויכולים להזמין אותו."
                  : "המוצר נשאר שמור אצלכם, אבל הקונים לא רואים אותו. אפשר להחזיר אותו מתי שרוצים."}
              </p>
            </div>

            {/* לספור או לא — הכמות עצמה למעלה, ליד המחיר */}
            <div className="pt-4 mb-5 border-t border-[var(--line)]">
              <div className="text-[13px] font-semibold mb-3">לספור כמה נשארו?</div>
              <Choice
                value={edit.trackStock}
                onChange={(v) => setEdit((s) => s && { ...s, trackStock: v })}
                on="כמות מוגבלת"
                off="בלי הגבלה"
                label="כמות מוגבלת או בלי הגבלה"
                testid="track-stock-choice"
              />
              <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed">
                {edit.trackStock
                  ? "הקונים רואים כמה נשארו, ו\"אזל\" כשנגמר. אי אפשר להזמין יותר ממה שיש."
                  : "לא סופרים, והמוצר תמיד זמין להזמנה."}
              </p>
            </div>
            </div>

            {/* שכפול ומחיקה: קישורים בסוף הטופס ולא עוד שני כפתורים קבועים בתחתית.
                שלושה כפתורים קבועים תפסו רבע מסך, והשאירו מעט מקום לטופס
                (מרינה, 12.2026: "תעבור על מסך המוצרים") */}
            {edit.id && (
              <div className="flex items-center justify-between flex-wrap gap-x-3 border-t border-[var(--line)] mt-2 pt-2 pb-1 text-[13px]" data-testid="editor-extra-actions">
                <button onClick={duplicateProduct} className="underline min-h-11 inline-flex items-center" data-testid="product-duplicate">
                  שכפול המוצר
                </button>
                {/* לינק למוצר אחד (duchan.app/abcde/12). רק כשהדוכן פתוח ורואים את המוצר */}
                {store.activated_at && edit.isVisible && (
                  <button onClick={shareProduct} className="underline min-h-11 inline-flex items-center gap-1" data-testid="product-share">
                    <Icon name="share" size={15} tone="none" />
                    לשתף את המוצר
                  </button>
                )}
                <button onClick={softDelete} className="underline text-[var(--danger)] min-h-11 inline-flex items-center" data-testid="product-delete">
                  מחיקת המוצר
                </button>
              </div>
            )}
          </div>

          {/* קבועה בתחתית ולא בתוך הגלילה — כדי שהצעד הבא לא ייעלם מתחת למסך.
              "לא מובן מה צריך לעשות" התברר להיות שהיא לא הגיעה לכפתור בכלל,
              לא שהיא לא ידעה שצריך ללחוץ עליו. */}
          <div className="px-gutter py-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] border-t border-[var(--line)] shrink-0 bg-white">
            <button onClick={save} disabled={busy || videoPrep}
              className="w-full bg-[var(--ink)] text-white py-3 text-sm font-bold disabled:opacity-50">
              {busy ? "שומרים…" : videoPrep ? "מכינים את הסרטון…" : "שמירה"}
            </button>
          </div>
          </div>
        </>
      )}

      {/* deleted products sheet */}
      {deletedOpen && (
        <>
          <div className="fixed inset-0 bg-black/45 z-40" onClick={() => setDeletedOpen(false)} />
          <div className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-50 bg-white px-gutter pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-h-[70%] overflow-y-auto">
            <div className="w-9 h-1 bg-black/15 mx-auto mb-3.5" />
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold">מוצרים שנמחקו</h2>
              <CloseX onClick={() => setDeletedOpen(false)} />
            </div>
            {deleted.length === 0 && (
              <p className="text-sm text-[var(--muted)] py-4 text-center">אין מוצרים לשחזור.</p>
            )}
            {deleted.map((p) => {
              const img = mediaUrl(p.poster_key) ?? mediaUrl(p.image_key);
              return (
                <div key={p.id} className="flex gap-3 items-center py-2 border-b border-[var(--line)] last:border-0">
                  <div className="w-10 h-10 bg-[var(--canvas)] flex items-center justify-center text-lg overflow-hidden">
                    {img ? (
                  <img src={img} alt="" className="w-full h-full object-cover" />
                ) : (
                  /* בלי תמונה: ריבוע ריק לא אמר כלום. מוצר עם תמונה נמכר הרבה יותר */
                  <span className="w-full h-full flex flex-col items-center justify-center gap-0.5 bg-[var(--warn-bg)] text-[var(--warn-ink)]" data-testid="row-no-photo">
                    <Icon name="camera" size={20} tone="none" />
                    <span className="text-[10.5px] font-bold leading-none">להוסיף תמונה</span>
                  </span>
                )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{p.name}</div>
                    <div className="text-[12px] text-[var(--muted)]">
                      נמחק ב-{new Date(p.deleted_at!).toLocaleDateString("he-IL")} · ₪{formatPrice(p.price)}
                    </div>
                  </div>
                  <button
                    onClick={() => restore(p)}
                    className="bg-[var(--ink)] text-white px-3.5 py-2 text-xs font-medium"
                  >
                    שחזור
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* recorder overlay */}
      {recOpen && (
        <div className="fixed inset-0 bg-[var(--ink)] z-[70] flex flex-col items-center justify-between py-8">
          <video ref={videoRef} muted playsInline className="absolute inset-0 w-full h-full object-cover opacity-90" />
          <CloseX corner onClick={closeRecorder} label="סגירת המצלמה" testid="recorder-close" className="bg-black/45 text-white opacity-100 mt-[env(safe-area-inset-top)]" />
          <div className="relative z-10 text-white text-xs bg-black/45 px-3.5 py-1.5 ">
            לחיצה ארוכה כדי להקליט · עד {RECORD_SECONDS} שניות · בלי קול
          </div>
          <div
            className="relative z-10 w-21 h-21 flex items-center justify-center select-none"
            style={{ width: 84, height: 84, touchAction: "none" }}
            onPointerDown={(e) => { e.preventDefault(); recStart(); }}
            onPointerUp={recStop}
            onPointerLeave={recStop}
          >
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r="39" fill="none" strokeWidth="5" stroke="rgba(255,255,255,.28)" />
              <circle cx="42" cy="42" r="39" fill="none" strokeWidth="5" stroke="var(--danger)"
                strokeDasharray="245" strokeDashoffset={245 * (1 - recProgress)} />
            </svg>
            <div className={`bg-[var(--danger)] transition-all ${recLive ? "w-9 h-9 " : "w-15 h-15 "}`}
              style={recLive ? { width: 34, height: 34 } : { width: 60, height: 60 }} />
          </div>
        </div>
      )}

      {/* המוצר הראשון עלה — הדוכן באוויר.
          המסך הזה עושה דבר אחד: מוציא אותה מכאן אל השיתוף. "אחר כך" קיים,
          אבל הוא קטן ואפור, כי הצעד הבא האמיתי הוא לשלוח את הלינק. */}
      {celebrate && store && (
        <div data-testid="first-product-celebration" className="fixed inset-0 z-[95] bg-white flex flex-col items-center justify-center text-center px-8 gap-4">
          <Icon name="party" size={68} tone="var(--lavender)" className="text-[var(--wood)]" />
          <h2 className="text-[22px] font-bold leading-tight">המוצר הראשון בדוכן!</h2>
          <p className="text-[13.5px] text-[var(--muted)] leading-relaxed max-w-xs">
            {store.activated_at ? (
              <>יש בו מוצר, והוא נראה בדיוק כמו שבניתם אותו.<br />עכשיו הדבר הכי כיף: לשלוח אותו לחברים.</>
            ) : (
              <>הדוכן עוד סגור, אז חברים לא יכולים להזמין.<br />{HOW_IT_OPENS}</>
            )}
          </p>
          {/* דוכן סגור: קודם ממלאים עוד מוצרים, ואז פותחים (app/shelf.tsx, המספרים שם) */}
          <a
            href={store.activated_at ? "/dashboard/settings#share" : "/activate"}
            className={`w-full max-w-xs py-4 text-[15px] font-bold ${store.activated_at ? "bg-[var(--ink)] text-white" : "order-1 border-[1.5px] border-[var(--line)]"}`}
            data-testid="celebration-next"
          >
            {store.activated_at ? "שליחה לחברים" : "לפתוח את הדוכן"}
          </a>
          <button
            onClick={() => {
              setCelebrate(false);
              openEditor(null);
            }}
            data-testid="celebration-more"
            className={`w-full max-w-xs py-4 text-[15px] font-bold ${store.activated_at ? "border-[1.5px] border-[var(--line)]" : "bg-[var(--ink)] text-white"}`}
          >
            להוסיף עוד מוצר
          </button>
          <a href={`/s/${store.slug}`} className="order-2 text-[13px] text-[var(--ink)] underline">
            לראות איך הדוכן נראה
          </a>
          <button onClick={() => setCelebrate(false)} className="order-3 text-[12.5px] text-[var(--faint)]">
            סגירה
          </button>
        </div>
      )}

      {justAdded && store && (
        /* מרינה, 11.2026: "לא צריך שהחדש אצלי בדוכן יחפור". אז: פעם ביום
           לכל היותר (shareOfferDue), שורה אחת קטנה, ונעלם לבד אחרי כמה שניות. */
        <div
          role="status"
          className="fixed bottom-24 inset-x-0 mx-auto max-w-sm px-gutter z-[90]"
          data-testid="new-product-share"
        >
          <div className="bg-white border border-[var(--line)] pr-3.5 pl-1.5 py-1.5 flex items-center gap-2">
            <p className="flex-1 text-[13px] leading-snug">המוצר נוסף לדוכן</p>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `חדש אצלי בדוכן: ${justAdded.name}` +
                  (parsePrice(justAdded.price) ? ` ב-₪${formatPrice(parsePrice(justAdded.price)!)}` : "") +
                  `\n${typeof window !== "undefined" ? window.location.origin : ""}${storePath(store.slug)}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setJustAdded(null)}
              className="text-[13px] underline px-2 min-h-10 flex items-center whitespace-nowrap"
              data-testid="new-product-share-wa"
            >
              לספר לחברים
            </a>
            <CloseX onClick={() => setJustAdded(null)} label="סגירה" testid="new-product-share-close" />
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-24 right-1/2 translate-x-1/2 bg-[var(--ink)] text-white px-4 py-2.5 text-[13px] z-[90]">
          {toast}
        </div>
      )}
    </div>
  );
}

/**
 * "בדוכנים אחרים «סקוויש» עולה בדרך כלל ₪10–₪15". מרינה, 11.2026 ("תתחיל
 * הכל", סבב 4 סעיף 3). טווח מצטבר בלבד, ורק כשיש מספיק דוכנים.
 */
function PriceHint({ name }: { name: string }) {
  const [hint, setHint] = useState<{ word: string; low: number; high: number } | null>(null);
  useEffect(() => {
    const n = name.trim();
    if (n.length < 3) {
      setHint(null);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/price-hint?name=${encodeURIComponent(n)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { hint: null }))
        .then((d) => setHint(d.hint ?? null))
        .catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [name]);
  if (!hint) return null;
  return (
    <p className="-mt-2.5 mb-4 text-[12.5px] text-[var(--muted)] leading-relaxed" data-testid="price-hint">
      בדוכנים אחרים «{hint.word}» עולה בדרך כלל{" "}
      <b className="text-[var(--ink)]">{hint.low === hint.high ? `₪${hint.low}` : `₪${hint.low}–₪${hint.high}`}</b>.
      המחיר אצלכם, ואתם מחליטים.
    </p>
  );
}

/** "לספר לחברים" אחרי מוצר חדש: פעם ביום לכל דוכן, לא אחרי כל מוצר. */
function shareOfferDue(storeId: string): boolean {
  const key = `duchan-new-share-${storeId}`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  try {
    if (localStorage.getItem(key) === today) return false;
    localStorage.setItem(key, today);
  } catch {}
  return true;
}

/** חיפוש ברשימת המוצרים: שם, תיאור וקטגוריות, בלי תלות באותיות סופיות או רווחים */
function matchesQuery(p: Product, q: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/[ךםןףץ]/g, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" } as Record<string, string>)[c]).replace(/\s+/g, " ").trim();
  const needle = norm(q);
  if (!needle) return true;
  const hay = norm([p.name, p.description ?? "", ...(p.categories ?? []), p.category ?? ""].join(" "));
  return hay.includes(needle);
}
