"use client";

import RoleGuide from "@/app/role-guide";
import Icon from "@/app/icons";
import Chevron from "@/app/chevron";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useStore } from "../use-store";
import { THEMES, themeCssVars, themeOrDefault, type ThemeKey } from "@/lib/themes";
import { squareImage, scaledImage, mediaUrl, MediaError } from "@/lib/media";
import { uploadBlob } from "@/lib/upload-client";
import { displayPhone, normalizePhone } from "@/lib/phone";
import { deliveryLine, isBitLink, isPayboxLink, isPayPhone, payMethods, payoutLabels, payoutLine, totalLines } from "@/lib/payouts";
import { COVERS, coverCss } from "@/lib/covers";
import { lookCssVars, hasCustomBg, readablePlate, ALL_LOOK_FONTS_HREF, LOOKS, LOOK_KEYS, PATTERNS, PATTERN_KEYS, isLookKey, isPatternKey, lookOrBase, patternCss, storeBackground, type LookKey } from "@/lib/looks";
import { ACTIVATION_PRICE, TEAM_FUND } from "@/lib/pricing";
import { formatPrice, parsePrice, typedPrice } from "@/lib/money";
import CategoryBar from "@/app/category-bar";
import CategoryDesigner from "../products/category-designer";
import { useCategoryImages } from "@/app/use-category-images";
import { scrollToTop } from "@/lib/scroll-root";
import CityPicker from "@/app/city-picker";
import ContactNote from "@/app/contact-note";
import { localityName, matchLocality } from "@/lib/localities";
import Dock from "../dock";
import { arrangeOrDefault, cleanMeta, layoutOrDefault, sizeOrDefault } from "@/lib/category-style";
import SettingsHub, { type HubGroup } from "./hub";
import Choice from "@/app/choice";
import { PayTrack } from "@/app/activate/payment-wait";
import SellerCoupons from "../share/seller-coupons";
import ShareSection from "./share-section";
import TeamSection from "./team-section";
import { OWNER_ONLY_SECTIONS, partnerPatch } from "@/lib/team-fields";
import InstallCard from "@/app/install-card";
import OrderAlerts from "../order-alerts";
import { setUnsaved, UNSAVED_PROMPT } from "@/lib/unsaved";
import { kupaCheck } from "../kupa/use-kupa";

// "החנות שלי" — המסך שמחזיק את המוצר. תצוגה מקדימה חיה: בוחרים ערכה והחנות משתנה מולך.

/**
 * המקטעים של "החנות שלי". כל אחד נפתח במסך משלו מתוך מסך הבית (hub.tsx).
 * המפתח הוא גם ה-hash בכתובת (#design), כך שכפתור "חזרה" של הטלפון
 * עובד, ואפשר לשלוח קישור ישר למקטע.
 */
const SECTIONS = {
  share: { icon: "link", title: "לשתף את הדוכן", intro: "" }, // האיור והמשפט שבמקטע עצמו מסבירים — מרינה: "מינימליסטי"
  design: { icon: "palette", title: "עיצוב הדוכן", intro: "לוחצים על השם, התיאור או התמונה כדי לשנות." },
  products: { icon: "star", title: "המוצרים בדוכן", intro: "מה מופיע בראש הדוכן, ומה קורה כשמשהו נגמר." },
  promo: { icon: "megaphone", title: "הודעה לקונים", intro: "מבצע, מתנה או עדכון. מופיע בדוכן מתחת לשם." },
  coupons: { icon: "gift", title: "קופונים", intro: "יוצרים כאן קוד הנחה, ושולחים אותו לחברים." },
  payment: { icon: "coins", title: "איך משלמים לי", intro: "מסמנים איך אפשר לשלם לכם." },
  shipping: { icon: "box", title: "משלוח ואיסוף", intro: "איך ההזמנה מגיעה לקונים. מדליקים מה שמתאים לכם." },
  order: { icon: "chat", title: "איך מגיעה הזמנה", intro: "ככה נראית הזמנה שמגיעה אליכם בוואטסאפ. אין כאן מה למלא." },
  app: { icon: "bell", title: "אפליקציה בטלפון", intro: "הדוכן כאייקון במסך הבית, עם הוראות שמתאימות לטלפון שלכם." },
  details: { icon: "phone", title: "הפרטים שלי", intro: "" },
  team: { icon: "heart", title: "לנהל ביחד", intro: "לא חובה. אפשר לנהל יחד עם חברים, אח או אחות, וכל אחד נכנס עם הטלפון שלו." },
} as const;
type SectionKey = keyof typeof SECTIONS;
/* העוגנים של הגרסה הקודמת (גלילה אחת) — קישורים ישנים ממשיכים לעבוד */
const SECTION_ALIASES: Record<string, SectionKey> = {
  "products-display": "products", about: "details", "order-msg": "order",
  identity: "design", // "שם ותמונה" אוחד לתוך "עיצוב הדוכן"
};
const asSection = (hash: string): SectionKey | null => {
  const k = decodeURIComponent(hash.replace(/^#/, ""));
  const key = (SECTION_ALIASES[k] ?? k) as SectionKey;
  return key in SECTIONS ? key : null;
};

const EMOJIS = ["🦄", "🍩", "🐼", "🍦", "🌈", "🍓", "🐻", "⭐", "🧁", "🐸"];

export default function SettingsPage() {
  const { store, setStore, loading, role } = useStore();
  const isPartner = role === "partner";
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [emoji, setEmoji] = useState("🦄");
  const [theme, setTheme] = useState<ThemeKey>("cloud");
  /* אילו קבוצות עיצוב פתוחות (1 צבעים, 2 סגנון, 3 רקע, 4 קטגוריות). סגורות
     כברירת מחדל; מה שנפתח נשאר פתוח גם בפעם הבאה (כמו "עוד אפשרויות" במוצר) */
  const [openGroups, setOpenGroups] = useState<string>("");
  useEffect(() => {
    try {
      setOpenGroups(localStorage.getItem("duchan-design-open") ?? "");
    } catch {}
  }, []);
  const toggleGroup = (n: number) =>
    setOpenGroups((g) => {
      const next = g.includes(String(n)) ? g.replace(String(n), "") : g + n;
      try {
        localStorage.setItem("duchan-design-open", next);
      } catch {}
      return next;
    });
  const isOpen = (n: number) => openGroups.includes(String(n));
  /* סגנון ורקע (0050). null = בסיס. התמונה עצמה נשמרת מיד בהעלאה,
     הבחירה ביניהם עוברת דרך "שמירת שינויים" כמו הערכה. */
  const [look, setLook] = useState<LookKey | null>(null);
  const [bgPattern, setBgPattern] = useState<string | null>(null);
  const [bgPreview, setBgPreview] = useState<string | null>(null);
  const [catDesignOpen, setCatDesignOpen] = useState(false);
  /* איך המוצרים מוצגים בדוכן (0053) */
  const [featuredTitle, setFeaturedTitle] = useState("");
  const [showSoldOut, setShowSoldOut] = useState(false);
  const bgRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState("");
  // מה שהחנות מספרת על עצמה, ואיך ההזמנה מגיעה אליה
  const [info, setInfo] = useState({
    about: "",
    // העיר נבחרת מרשימת היישובים (0070). אין יותר טקסט חופשי.
    cityId: null as number | null,
    age: "" as string,
    ships: false,
    shipping_note: "",
    shipping_price: "" as string,
    pickup: true,
    pickup_note: "",
  });
  /* ההודעה לקונות — "מבצע החודש". נשמרת גם כשהיא כבויה, כדי שכיבוי
     לא ימחק מה שנכתב. */
  const [promo, setPromo] = useState({ promo_on: false, promo_title: "", promo_text: "" });
  const [toast, setToast] = useState("");
  const [placeDigits, setPlaceDigits] = useState(false);
  const [dirty, setDirty] = useState(false);
  // איך הקונה משלמת לילדה. נפרד לגמרי מתשלום ההקמה לדוכן (activated_at / payment_*).
  const [payout, setPayout] = useState({
    payout_bit: true,
    payout_paybox: false,
    payout_cash: true,
    payout_note: "" as string | null,
    payout_link: "" as string | null,
    payout_bit_link: "" as string | null,
    payout_paybox_link: "" as string | null,
    payout_bit_phone: "" as string | null,
    payout_paybox_phone: "" as string | null,
    payout_whatsapp: false,
  });
  const coverRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [preset, setPreset] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  /* איזו תמונה עולה עכשיו. בלי זה לא קרה כלום על המסך עד שההעלאה נגמרה,
     ובקליטה חלשה זה נראה תקוע: לחצו שוב, בחרו שוב, והעלו פעמיים. */
  const [uploading, setUploading] = useState<null | "cover" | "avatar" | "background">(null);
  const categoryImages = useCategoryImages(store?.id);
  // המוצרים האמיתיים, כדי שהעריכה תיראה על הדוכן עצמו ולא על דוגמה
  const [products, setProducts] = useState<
    { id: string; name: string; price: number; image_key: string | null; poster_key: string | null }[]
  >([]);

  /* הטופס מתמלא מהחנות פעם אחת — כשהיא נטענת (או כשמחליפים חנות).
     לא בכל עדכון שלה: בחירת קאבר, העלאת תמונה או "בהפסקה" מעדכנות את
     store מיד, וכשהאפקט רץ על כל עדכון הוא דרס כל מה שהוקלד ועוד לא
     נשמר — השם, התיאור, הצבעים. בדיקת השמירה המלאה תפסה את זה. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!store) return;
    setName(store.display_name);
    // תיאור אחד. חנות שכבר כתבה גם משפט קצר וגם תיאור ארוך רואה את שניהם
    // מאוחדים לשדה אחד, כדי שכלום ממה שהיא כתבה לא ייעלם מהמסך.
    setTagline([store.tagline, store.about].filter(Boolean).join(" ").trim().slice(0, 140));
    setEmoji(store.emoji);
    setTheme(store.theme);
    setLook(isLookKey(store.look) ? store.look : null);
    setBgPattern(isPatternKey(store.bg_pattern) || (store.bg_pattern === "photo" && store.bg_key) ? store.bg_pattern! : null);
    setBgPreview(mediaUrl(store.bg_key ?? null));
    setFeaturedTitle(store.featured_title ?? "");
    setShowSoldOut(store.show_sold_out === true);
    setPhone(displayPhone(store.contact_phone));
    setCoverPreview(mediaUrl(store.cover_key));
    setPreset(store.cover_preset ?? null);
    setPromo({
      promo_on: store.promo_on ?? false,
      promo_title: store.promo_title ?? "",
      promo_text: store.promo_text ?? "",
    });
    setInfo({
      about: store.about ?? "",
      // דוכן ישן שעוד לא מופה: אם הטקסט הישן הוא שם מדויק של יישוב, הוא
      // נבחר מראש, והשמירה הבאה כבר תכתוב את המזהה
      cityId: store.city_id ?? matchLocality(store.city),
      age: store.age == null ? "" : String(store.age),
      ships: store.ships ?? false,
      shipping_note: store.shipping_note ?? "",
      shipping_price: store.shipping_price == null ? "" : String(store.shipping_price),
      pickup: store.pickup !== false || !store.ships,
      pickup_note: store.pickup_note ?? "",
    });
    setAvatarPreview(mediaUrl(store.avatar_key));
    setPayout({
      payout_bit: store.payout_bit ?? true,
      payout_paybox: store.payout_paybox ?? false,
      payout_cash: store.payout_cash ?? true,
      payout_note: store.payout_note ?? "",
      payout_link: store.payout_link ?? "",
      // הלינק הישן נודד לשדה לפי הסוג שלו — המסך מציג רק את השניים החדשים
      payout_bit_link: store.payout_bit_link ?? (store.payout_link && isBitLink(store.payout_link) ? store.payout_link : ""),
      payout_paybox_link: store.payout_paybox_link ?? (store.payout_link && isPayboxLink(store.payout_link) ? store.payout_link : ""),
      payout_bit_phone: store.payout_bit_phone ?? "",
      payout_paybox_phone: store.payout_paybox_phone ?? "",
      payout_whatsapp: store.payout_whatsapp ?? false,
    });
  }, [store?.id]);

  // המוצרים האמיתיים של הדוכן, להצגה מתחת לעריכה
  useEffect(() => {
    if (!store) return;
    supabaseBrowser()
      .from("products")
      .select("id, name, price, image_key, poster_key")
      .eq("store_id", store.id)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true })
      .limit(6)
      .then(({ data }) => setProducts(data ?? []));
  }, [store]);

  /* איזה מקטע פתוח. null = מסך הבית. מסונכרן עם ה-hash בכתובת. */
  const [section, setSection] = useState<SectionKey | null>(null);
  const pushedRef = useRef(false);
  useEffect(() => {
    const read = () => {
      setSection(asSection(window.location.hash));
      scrollToTop();
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const openSection = (key: string) => {
    if (!(key in SECTIONS)) return;
    pushedRef.current = true;
    window.location.hash = key;
  };
  /* חזרה: אם נכנסנו מכאן — אחורה בהיסטוריה (כמו כפתור החזרה של הטלפון).
     אם הגענו מקישור ישיר למקטע — פשוט למסך הבית, בלי לצאת מהאתר. */
  const closeSection = async () => {
    /* "חזרה" שומרת. ילדה שמשנה משהו ולוחצת חזרה מצפה שזה יישאר — לא
       שתצטרך לזכור כפתור שמירה. אם אי אפשר לשמור (מספר לא תקין וכו'),
       נשארים במקטע וההודעה אומרת למה. */
    if (dirty && !(await save())) return;
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname);
      setSection(null);
      scrollToTop();
    }
  };


  useEffect(() => {
    setUnsaved(dirty);
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = UNSAVED_PROMPT;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => () => setUnsaved(false), []);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };

  /** מרעננת את דף החנות מיד — אחרת השינוי מופיע לקונות רק אחרי דקה */
  const refreshStorePage = (slug: string) =>
    fetch("/api/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    }).catch(() => {});

  const t = themeOrDefault(theme);
  const lk = lookOrBase(look);
  const previewBg = hasCustomBg(bgPattern, bgPreview);

  async function save(): Promise<boolean> {
    if (!store) return false;
    // שותף/ה לא נוגע/ת בטלפון ההזמנות ובפרטי התשלום (0057) — לא בודקים אותם
    // בלי מספר (נרשמו עם שם וסיסמה): מוסיפים אותו כשפותחים את הדוכן, לא כאן
    const normalized = isPartner || !store.contact_phone ? store.contact_phone : normalizePhone(phone);
    if (!normalized && store.contact_phone) {
      showToast("מספר הוואטסאפ לא נראה תקין. כדאי לבדוק אותו ב'הפרטים שלי'");
      return false;
    }
    const bitLink = payout.payout_bit_link?.trim();
    if (bitLink && !isBitLink(bitLink)) {
      showToast("לינק הביט לא נראה כמו לינק מאפליקציית ביט");
      return false;
    }
    const payboxLink = payout.payout_paybox_link?.trim();
    if (payboxLink && !isPayboxLink(payboxLink)) {
      showToast("לינק הפייבוקס לא נראה כמו לינק מאפליקציית פייבוקס");
      return false;
    }
    const bitPhone = payout.payout_bit_phone?.trim();
    if (bitPhone && !isPayPhone(bitPhone)) {
      showToast("מספר הביט לא נראה כמו מספר נייד ישראלי");
      return false;
    }
    const payboxPhone = payout.payout_paybox_phone?.trim();
    if (payboxPhone && !isPayPhone(payboxPhone)) {
      showToast("מספר הפייבוקס לא נראה כמו מספר נייד ישראלי");
      return false;
    }
    const supa = supabaseBrowser();
    const patch = {
      display_name: name.trim() || store.display_name,
      tagline: tagline.trim() || null,
      emoji,
      theme,
      look,
      bg_pattern: bgPattern,
      featured_title: featuredTitle.trim().slice(0, 40) || null,
      show_sold_out: showSoldOut,
      contact_phone: normalized,
      payout_bit: payout.payout_bit,
      payout_paybox: payout.payout_paybox,
      payout_cash: payout.payout_cash,
      payout_note: payout.payout_note?.trim() || null,
      payout_link: payout.payout_link?.trim() || null,
      payout_bit_link: payout.payout_bit_link?.trim() || null,
      payout_paybox_link: payout.payout_paybox_link?.trim() || null,
      payout_bit_phone: payout.payout_bit_phone?.replace(/\D/g, "") || null,
      payout_paybox_phone: payout.payout_paybox_phone?.replace(/\D/g, "") || null,
      payout_whatsapp: payout.payout_whatsapp,
      // התיאור כולו יושב ב-tagline. about מתאפס בשמירה כדי שהדוכן לא יציג
      // את אותו טקסט פעמיים, אחרי שהתוכן שלו כבר אוחד לשדה היחיד.
      about: null,
      city_id: info.cityId,
      age: info.age !== "" && Number(info.age) >= 5 && Number(info.age) <= 18 ? Number(info.age) : null,
      ships: info.ships,
      // נשמרים גם כשהמשלוח כבוי, כדי שהדלקה מחדש לא תתחיל מאפס
      shipping_note: info.shipping_note.trim() || null,
      shipping_price: info.shipping_price !== "" ? Math.min(200, parsePrice(info.shipping_price) ?? 0) : null,
      pickup: info.pickup,
      pickup_note: info.pickup_note.trim() || null,
      promo_on: promo.promo_on,
      promo_title: promo.promo_title.trim().slice(0, 40) || null,
      promo_text: promo.promo_text.trim().slice(0, 180) || null,
    };
    /**
     * שמירה שעומדת בפער סכמה.
     *
     * העדכון נוגע בעמודות שנוספו במיגרציות מאוחרות (payout_link, about,
     * city, age, ships, order_intro…). מספיק שאחת מהן חסרה בדאטהבייס כדי
     * ש-PostgREST יחזיר 400 על *כל* הבקשה, וגם שינוי שם החנות לא נשמר.
     * זה בדיוק מה שנראה מבחוץ כמו "לא נשמרים לי שינויים".
     *
     * PostgREST אומר בשגיאה איזו עמודה חסרה, אז מורידים אותה ומנסים שוב.
     * מה שאפשר לשמור נשמר, ומה שלא נאמר במפורש במקום להיבלע.
     */
    // שותף/ה שולח/ת רק את מה שמותר לו/ה — ראה lib/team-fields.ts
    const attempt: Record<string, unknown> = isPartner ? { ...partnerPatch(patch) } : { ...patch };
    const dropped: string[] = [];
    let lastError = "";

    for (let i = 0; i <= 8; i++) {
      const { error } = await supa.from("stores").update(attempt).eq("id", store.id);
      if (!error) break;
      lastError = error.message;
      const missing = /'([a-z_]+)' column/.exec(error.message)?.[1];
      if (!missing || !(missing in attempt) || i === 8) {
        console.error("[settings] save failed:", error.message);
        showToast("השמירה נכשלה, לנסות שוב");
        return false;
      }
      delete attempt[missing];
      dropped.push(missing);
    }

    setStore({ ...store, ...(attempt as Partial<typeof store>) });
    refreshStorePage(store.slug);
    setDirty(false);
    if (dropped.length) {
      console.error("[settings] saved without missing columns:", dropped.join(", "), lastError);
      showToast(`נשמר, חוץ מ-${dropped.length} שדות שעוד אי אפשר לשמור. לנסות שוב מאוחר יותר`);
    } else {
      showToast("נשמר");
    }
    kupaCheck(); // פרטי תשלום / תיאור לדוכן נותנים אותות
    return true;
  }

  async function onCover(file: File) {
    if (!store || uploading) return;
    setUploading("cover");
    const before = coverPreview;
    try {
      let blob: Blob;
      try {
        /* בלי חיתוך לריבוע: הקאבר הוא פס רחב, וריבוע היה מוחק את הצדדים של
           צילום לרוחב לפני שהפס חותך שוב. המסך חותך פעם אחת, מהתמונה המלאה. */
        blob = await scaledImage(file, 1600);
      } catch (e) {
        showToast(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה");
        return;
      }
      const local = URL.createObjectURL(blob);
      setCoverPreview(local); // רואים את התמונה מיד, עם "מעלים..." עליה
      const r = await uploadBlob("cover", blob, store.id);
      if ("error" in r) {
        setCoverPreview(before);
        showToast(r.error);
        return;
      }
      const { error } = await supabaseBrowser().from("stores").update({ cover_key: r.key }).eq("id", store.id);
      if (error) {
        setCoverPreview(before);
        showToast("השמירה נכשלה, לנסות שוב");
        return;
      }
      setStore({ ...store, cover_key: r.key });
      refreshStorePage(store.slug);
      showToast("תמונת הקאבר עודכנה");
    } finally {
      setUploading(null);
    }
  }

  /** רקע מוכן. תמונה שהועלתה גוברת עליו, אז מסירים אותה. */
  async function pickPreset(key: string) {
    if (!store) return;
    const supa = supabaseBrowser();
    const { error } = await supa.from("stores").update({ cover_preset: key, cover_key: null }).eq("id", store.id);
    if (error) {
      showToast("השמירה נכשלה, לנסות שוב");
      return;
    }
    setPreset(key);
    setCoverPreview(null);
    setStore({ ...store, cover_preset: key, cover_key: null });
    refreshStorePage(store.slug);
    showToast("הקאבר עודכן");
  }

  async function removeCover() {
    if (!store) return;
    const supa = supabaseBrowser();
    const { error } = await supa.from("stores").update({ cover_key: null }).eq("id", store.id);
    if (error) {
      showToast("השמירה נכשלה, לנסות שוב");
      return;
    }
    setCoverPreview(null);
    setStore({ ...store, cover_key: null });
    refreshStorePage(store.slug);
    showToast("תמונת הקאבר הוסרה");
  }

  /** תמונת רקע לכל הדף, בפרופורציות המקוריות. עוברת בקנבס (EXIF), ונשמרת מיד. */
  async function onBackground(file: File) {
    if (!store || uploading) return;
    setUploading("background");
    const before = { preview: bgPreview, pattern: bgPattern };
    try {
      let blob: Blob;
      try {
        blob = await scaledImage(file, 1600);
      } catch (e) {
        showToast(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה");
        return;
      }
      setBgPreview(URL.createObjectURL(blob));
      setBgPattern("photo");
      const r = await uploadBlob("background", blob, store.id);
      if ("error" in r) {
        setBgPreview(before.preview);
        setBgPattern(before.pattern);
        showToast(r.error);
        return;
      }
      const { error } = await supabaseBrowser()
        .from("stores")
        .update({ bg_key: r.key, bg_pattern: "photo" })
        .eq("id", store.id);
      if (error) {
        setBgPreview(before.preview);
        setBgPattern(before.pattern);
        showToast("השמירה נכשלה, לנסות שוב");
        return;
      }
      setStore({ ...store, bg_key: r.key, bg_pattern: "photo" });
      refreshStorePage(store.slug);
      showToast("תמונת הרקע עודכנה");
    } finally {
      setUploading(null);
    }
  }

  /** הסרת התמונה: הקובץ נשאר ב-R2 (כמו קאבר), הדוכן חוזר לרקע אחר. נשמר מיד. */
  async function removeBackground() {
    if (!store) return;
    const next = bgPattern === "photo" ? null : bgPattern;
    const { error } = await supabaseBrowser()
      .from("stores")
      .update({ bg_key: null, bg_pattern: next })
      .eq("id", store.id);
    if (error) {
      showToast("משהו השתבש, לנסות שוב");
      return;
    }
    setBgPreview(null);
    setBgPattern(next);
    setStore({ ...store, bg_key: null, bg_pattern: next });
    refreshStorePage(store.slug);
    showToast("תמונת הרקע הוסרה");
  }

  /** בסיס = בלי סגנון ובלי רקע. הצבעים נשארים — הם בחירה נפרדת. */
  function resetDesign() {
    setLook(null);
    setBgPattern(null);
    setDirty(true);
    showToast("חזרנו לבסיס. לוחצים 'שמירת שינויים' כדי שזה יופיע בדוכן");
  }

  async function onAvatar(file: File) {
    if (!store || uploading) return;
    setUploading("avatar");
    const before = avatarPreview;
    try {
      let blob: Blob;
      try {
        blob = await squareImage(file, 400);
      } catch (e) {
        showToast(e instanceof MediaError ? e.message : "לא הצלחנו לקרוא את התמונה");
        return;
      }
      setAvatarPreview(URL.createObjectURL(blob));
      const r = await uploadBlob("avatar", blob, store.id);
      if ("error" in r) {
        setAvatarPreview(before);
        showToast(r.error);
        return;
      }
      const { error } = await supabaseBrowser().from("stores").update({ avatar_key: r.key }).eq("id", store.id);
      if (error) {
        setAvatarPreview(before);
        showToast("השמירה נכשלה, לנסות שוב");
        return;
      }
      setStore({ ...store, avatar_key: r.key });
      refreshStorePage(store.slug);
      showToast("תמונת הפרופיל עודכנה");
    } finally {
      setUploading(null);
    }
  }

  async function removeAvatar() {
    if (!store) return;
    const supa = supabaseBrowser();
    const { error } = await supa.from("stores").update({ avatar_key: null }).eq("id", store.id);
    if (error) {
      showToast("השמירה נכשלה, לנסות שוב");
      return;
    }
    setAvatarPreview(null);
    setStore({ ...store, avatar_key: null });
    refreshStorePage(store.slug);
    showToast("חזרנו לאמוג'י");
  }

  async function logout() {
    const supa = supabaseBrowser();
    await supa.auth.signOut({ scope: "local" });
    window.location.href = "/";
  }

  // מצב חופשה: השהיה עצמית. blocked שמור לאדמין — הבעלות לא יכולה לשנות אותו.
  async function togglePause() {
    if (!store || store.status === "blocked") return;
    const next = store.status === "active" ? "paused" : "active";
    const supa = supabaseBrowser();
    const { error } = await supa.from("stores").update({ status: next }).eq("id", store.id);
    if (error) {
      showToast("משהו השתבש, לנסות שוב");
      return;
    }
    setStore({ ...store, status: next });
    await refreshStorePage(store.slug);
    showToast(next === "paused" ? "הדוכן בהפסקה. מי שנכנס ללינק רואה 'הדוכן סגור כרגע'" : "הדוכן פתוח שוב");
  }

  /* מצב חופשה (0076). מרינה, 11.2026 ("תתחיל הכל", סבב 4): הדוכן נשאר גלוי
     עם המוצרים, ורק ההזמנה סגורה, עם "חוזרים ב-…". במקום "הפסקה" שסגרה
     את כל הדוכן. */
  async function saveAway(next: { away: boolean; away_until: string | null }) {
    if (!store) return;
    const { error } = await supabaseBrowser().from("stores").update(next).eq("id", store.id);
    if (error) {
      showToast("משהו השתבש, לנסות שוב");
      return;
    }
    setStore({ ...store, ...next });
    await refreshStorePage(store.slug);
    showToast(next.away ? "הדוכן בחופשה. רואים את המוצרים, אבל אי אפשר להזמין" : "הדוכן פתוח שוב להזמנות");
  }

  if (loading) return <div className="p-6 text-sm text-[var(--muted)]">רגע…</div>;
  if (!store) return null;

  const storeUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/s/${store.slug}`;

  /** משלוח ואיסוף: אי אפשר לכבות את שניהם */
  function setWays(ships: boolean, pickup: boolean) {
    if (!ships && !pickup) return showToast("צריך להשאיר דרך אחת: משלוח או איסוף");
    setInfo((i) => ({ ...i, ships, pickup }));
    setDirty(true);
  }

  /* שורת התשלום בהודעה מונה את כל מה שסומן, ולא את מה שהקונה בחרה:
     בשלב ההודעה עוד לא שילמו, אז מה שמועיל זה מה שהדוכן מקבל. */
  const payLabels = payoutLabels(payout);
  /* התצוגה מדגימה קונה שבחרה — לכן האמצעי הראשון שסימנת, ולא הרשימה
     כולה. זה בדיוק מה שיגיע אלייך בפועל. */
  const payExampleLine = payoutLine(payout, payMethods(payout)[0]?.key ?? null);
  const shipExampleLine = deliveryLine({
    ships: info.ships,
    wantsShipping: true,
    note: info.shipping_note,
    price: info.shipping_price === "" ? null : Number(info.shipping_price),
  });

  /* ── מסך הבית ── */
  const statusChip =
    store.status === "blocked" ? { t: "הושבת", bg: "var(--danger-bg)", fg: "var(--danger)" }
    : store.status !== "active" ? { t: "בהפסקה", bg: "var(--warn-bg)", fg: "var(--warn-ink)" }
    : !store.activated_at ? { t: "הדוכן סגור", bg: "var(--warn-bg)", fg: "var(--warn-ink)" }
    : { t: "פתוח להזמנות", bg: "var(--ok-bg)", fg: "var(--ok-ink)" };

  const hero = (
    <div
      className="overflow-hidden border border-[var(--line)]"
      style={{ background: storeBackground(t, bgPattern, bgPreview), color: t.ink, fontFamily: lk.font }}
      data-testid="settings-hero"
    >
      <div
        className="h-20"
        style={
          coverPreview
            ? { backgroundImage: `url(${coverPreview})`, backgroundSize: "cover", backgroundPosition: "center" }
            : { background: coverCss(preset) }
        }
      />
      <div className="px-4 pb-4 -mt-9 text-center">
        {/* התמונה מעל השם, אחד מתחת לשני — לא זה ליד זה */}
        <span
          className="flex mx-auto w-[72px] h-[72px] items-center justify-center text-4xl overflow-hidden"
          style={{ background: t.surface, border: `3px solid ${t.bg}`, borderRadius: lk.radius }}
        >
          {avatarPreview ? <img src={avatarPreview} alt="" className="w-full h-full object-cover" /> : emoji}
        </span>
        <div
          className={previewBg ? "mt-2 px-3 py-2 w-fit mx-auto" : "mt-1"}
          style={previewBg ? { ...readablePlate(t), borderRadius: lk.radius } : undefined}
        >
          <div className="text-[19px] font-bold leading-tight">{name || "הדוכן שלכם"}</div>
          <span
            className="inline-block mt-1.5 text-[11.5px] font-bold px-2.5 py-1"
            style={{ background: statusChip.bg, color: statusChip.fg, fontFamily: "var(--font-body)" }}
            data-testid="store-status-chip"
          >
            {statusChip.t}
          </span>
        </div>
        {!store.activated_at && (
          <div
            data-testid="preview-notice"
            className="mt-3 bg-white/90 px-3 py-2 text-[12px] text-[var(--warn-ink)] leading-relaxed"
            style={{ fontFamily: "var(--font-body)" }}
          >
            אפשר לראות אותו, אבל עוד אי אפשר להזמין. {store.payment_claimed_at ? "הוא נפתח כשהכסף מגיע." : "פותחים אותו יחד עם ההורים."}
          </div>
        )}
        <a
          href={storeUrl}
          className="fx-press block mt-3 bg-white/95 border border-black/10 py-2.5 text-[13px] font-bold text-[var(--ink)]"
          style={{ fontFamily: "var(--font-body)" }}
          data-testid="view-store"
        >
          לראות את הדוכן כמו שהקונים רואים ←
        </a>
      </div>
    </div>
  );

  const statusRow =
    store.status === "blocked" ? (
      <div className=" bg-[var(--danger-bg)] border border-[var(--danger-line)] p-3.5 text-[13px] text-[var(--danger)]">
        הדוכן הושבת על ידי הנהלת דוכן.
      </div>
    ) : (
      store.status === "paused" ? (
        /* הפסקה ישנה (status = paused): הדוכן סגור לגמרי. כפתור אחד לפתוח. */
        <div className="pt-4 border-t border-[var(--line)] flex flex-col gap-2.5">
          <div className="text-[14px] font-bold">הדוכן בהפסקה</div>
          <div className="text-[12px] text-[var(--muted)] leading-snug">מי שנכנס ללינק רואה &apos;הדוכן סגור כרגע&apos;. הכל נשמר.</div>
          <button onClick={() => togglePause()} className="bg-[var(--ink)] text-white min-h-11 text-[13.5px] font-bold" data-testid="store-reopen">
            לפתוח את הדוכן
          </button>
        </div>
      ) : (
      <div className="pt-4 border-t border-[var(--line)] flex flex-col gap-2.5" data-testid="away-card">
        <div className="flex items-center gap-3">
        <span className="w-10 h-10 shrink-0 flex items-center justify-center text-[19px] bg-[var(--sand)]" aria-hidden>
          <Icon name={store.away ? "hourglass" : "shop"} size={20} tone="var(--ink)" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-bold">{store.away ? "הדוכן בחופשה" : "הדוכן פתוח"}</div>
          <div className="text-[12px] text-[var(--muted)] leading-snug mt-0.5">
            {store.away
              ? "רואים את הדוכן ואת המוצרים, אבל אי אפשר להזמין. הכל נשמר."
              : "מבחנים? חופש? אפשר לצאת לחופשה, והדוכן נשאר גלוי בלי הזמנות."}
          </div>
        </div>
        </div>
        <Choice
          value={!store.away}
          onChange={(open) => saveAway({ away: !open, away_until: open ? null : store.away_until ?? null })}
          on="פתוח להזמנות"
          off="בחופשה"
          label="הדוכן פתוח להזמנות או בחופשה"
          testid="store-open"
        />
        {store.away && (
          <label className="flex items-center justify-between gap-3 text-[13px]">
            <span>חוזרים ב- <span className="text-[var(--muted)]">(לא חובה)</span></span>
            <input
              type="date"
              value={store.away_until ?? ""}
              min={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" })}
              onChange={(e) => saveAway({ away: true, away_until: e.target.value || null })}
              className="border border-[var(--line)] px-2.5 py-2 text-[13px] bg-white"
              data-testid="away-until"
              aria-label="חוזרים בתאריך"
            />
          </label>
        )}
      </div>
      )
    );

  const bgLabel = bgPattern === "photo" ? "התמונה שלי" : bgPattern && isPatternKey(bgPattern) ? PATTERNS[bgPattern].label : "בלי רקע";
  const catCount = store.categories?.length ?? 0;
  const rowShare = { key: "share", icon: "link", title: "לשתף את הדוכן", summary: store.activated_at ? "הלינק לדוכן והודעות מוכנות לוואטסאפ" : "נפתח אחרי שהדוכן נפתח" } as const;
  const rowDesign = {
    key: "design", icon: "palette", title: "עיצוב הדוכן",
    summary: [name || "בלי שם", themeOrDefault(theme).label, lookOrBase(look).label, bgLabel].filter(Boolean).join(" · "),
  } as const;
  const rowPayment = {
    key: "payment", icon: "coins", title: "איך משלמים לי",
    summary: payLabels.length ? payLabels.join(" · ") : "עוד לא סומן",
    ...(isPartner ? { locked: "רק ראש הדוכן משנה את זה" } : {}),
  } as const;
  /* למעלה רק שלושה: לשתף, איך נראה, ואיך משלמים. כל השאר ב"עוד הגדרות". */
  const groups: HubGroup[] = [{ title: "", rows: [rowShare, rowDesign, rowPayment] }];
  const more: HubGroup[] = [
    {
      title: "לשתף",
      rows: [
        { key: "stickers", icon: "sparkle", title: "סטיקרים של דוכן", summary: "\"דינג! הזמנה חדשה\", \"ארזתי לך!\" ועוד, לוואטסאפ", href: "/dashboard/stickers", testid: "settings-stickers-link" },
      ],
    },
    {
      title: "העיר",
      rows: [
        { key: "market", icon: "pin", title: "השוק של העיר", summary: "הדוכנים של ילדים מהעיר, באישור ההורים", href: "/dashboard/market", testid: "settings-market-link" },
      ],
    },
    {
      title: "מה רואים בדוכן",
      rows: [
        {
          key: "week", icon: "sparkle", title: "מבצעי השבוע", href: "/dashboard/week", testid: "settings-week-link",
          summary: store.week_on ? "מופיעים בדוכן" : "מוצרים במחיר מיוחד, בראש הדוכן",
        },
        {
          key: "products", icon: "star", title: "המוצרים בדוכן",
          summary: `${featuredTitle.trim() || "המומלצים שלי"} · ${showSoldOut ? "מציג גם מה שאזל" : "מה שאזל מוסתר"}`,
        },
        {
          key: "promo", icon: "megaphone", title: "הודעה לקונים",
          summary: promo.promo_on && promo.promo_text.trim() ? `מופיעה: ${promo.promo_title.trim() || promo.promo_text.trim()}` : "כבויה",
        },
        {
          key: "coupons", icon: "gift", title: "קופונים",
          summary: "קוד הנחה שקונים מקלידים בהזמנה", testid: "settings-coupons-link",
        },
      ],
    },
    {
      title: "הזמנות",
      rows: [
        {
          key: "shipping", icon: "box", title: "משלוח ואיסוף",
          summary: [
            info.ships && (info.shipping_price !== "" ? `משלוח ₪${formatPrice(parsePrice(info.shipping_price))}` : "משלוח"),
            info.pickup && "איסוף עצמי",
          ].filter(Boolean).join(" · "),
        },
        { key: "order", icon: "chat", title: "איך מגיעה הזמנה", summary: "מה קורה כשמישהו מזמין" },
      ],
    },
    {
      title: "חשבון",
      rows: [
        { key: "app", icon: "bell", title: "אפליקציה והתראות", summary: "אייקון במסך הבית והתראה על כל הזמנה" },
        { key: "guides", icon: "video", title: "מדריכים בסרטונים", summary: "חצי דקה, ויודעים איך", href: "/guides", testid: "settings-guides-link" },
        { key: "news", icon: "sparkle", title: "מה חדש בדוכן", summary: "כל השינויים, ואיך משתמשים בהם", href: "/dashboard/news", testid: "settings-news-link" },
        { key: "pin", icon: "lock", title: "סיסמה וכניסה", summary: "איך נכנסים לדוכן מטלפון אחר", href: "/pin?next=/dashboard/settings", testid: "settings-pin-link" },
        {
          key: "details", icon: "phone", title: "הפרטים שלי",
          summary: [normalizePhone(phone) ? displayPhone(normalizePhone(phone)!) : phone, localityName(info.cityId)].filter(Boolean).join(" · "),
          ...(isPartner ? { locked: "רק ראש הדוכן משנה את זה" } : {}),
        },
      ],
    },
  ];

  return (
    <div>
      {/* הגופנים של כל הסגנונות — לדוכן הקטן בכל המקטעים. בלי precedence:
          כשל טעינה צריך להיות שקט, לא שגיאת JS */}
      <link rel="stylesheet" href={ALL_LOOK_FONTS_HREF} />

      {!section ? (
        <SettingsHub
          hero={hero}
          status={store.activated_at || store.status === "blocked" ? statusRow : null}
          groups={groups}
          more={more}
          onOpen={openSection}
          /* דוכן משותף (0057) — אזור נפרד בסוף, ולא שורה בין ההגדרות, כדי
             שלא ייראה כמו עוד דבר שחייבים למלא. מרינה: "שלא יחשבו שזה חובה". */
          optional={
            <button
              onClick={() => openSection("team")}
              data-testid="hub-team"
              aria-label="לנהל את הדוכן ביחד"
              className="fx-press w-full text-right border border-dashed border-[var(--line)] bg-transparent px-4 py-3.5 flex items-center gap-3"
            >
              <span className="w-10 h-10 shrink-0 flex items-center justify-center bg-[var(--canvas)]" aria-hidden><Icon name="heart" size={22} /></span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2">
                  <span className="text-[14px] font-bold text-[var(--ink)]">לנהל את הדוכן ביחד</span>
                  <span className="text-[10.5px] font-bold px-1.5 py-0.5 bg-[var(--sand)] text-[var(--muted)]">לא חובה</span>
                </span>
                <span className="block text-[12px] text-[var(--muted)] mt-0.5 leading-snug">
                  {isPartner
                    ? "אתם שותפים בדוכן הזה · מה אפשר לעשות, ומי בצוות"
                    : "אפשר להזמין חברים, אח או אחות לנהל איתכם את הדוכן"}
                </span>
              </span>
              <Chevron className="text-[var(--faint)]" />
            </button>
          }
          /* התשלום היה מוסתר מאחורי "לפרסם את הדוכן", ולא היה ברור שיש כאן
             שני שלבים: משלמים, ואז מרינה מאשרת. עכשיו זה כתוב במפורש. */
          before={
            <div className="flex flex-col gap-3">
              {!store.activated_at && isPartner ? (
                <div data-testid="publish-partner" className="bg-[var(--canvas)] border border-[var(--line)] p-4 text-[13px] leading-relaxed">
                  <b>הדוכן עוד לא פתוח להזמנות.</b> את הפתיחה ואת התשלום עושה ראש הדוכן. בינתיים אפשר להוסיף מוצרים ולעצב.
                </div>
              ) : !store.activated_at && store.payment_claimed_at ? (
                <a href="/activate" data-testid="publish-cta" className="block bg-white border border-[var(--line)] p-4">
                  <span className="block text-[16px] font-bold">הדוכן עדיין סגור</span>
                  <span className="block text-[13px] text-[var(--muted)] leading-relaxed mt-0.5 mb-3.5">סימנתם ששילמתם. כשהכסף מגיע, הדוכן נפתח.</span>
                  <PayTrack />
                </a>
              ) : !store.activated_at ? (
                <a href="/activate" data-testid="publish-cta" className="fx-shine bg-[var(--ink)] text-white p-4 block">
                  <div className="text-[15px] font-bold">
                    לפתוח את הדוכן להזמנות ←
                  </div>
                    <div className="text-[12.5px] opacity-80 leading-relaxed mt-1">
                      משלמים ₪{ACTIVATION_PRICE} פעם אחת, ואנחנו פותחים את הדוכן לחברים.{TEAM_FUND.active ? " הכסף מועבר כתרומה." : ""}
                    </div>
                </a>
              ) : null}
              {/* הצעה להוסיף למסך הבית — נעלמת כשכבר מותקן או כשסוגרים */}
              <InstallCard />
            </div>
          }
          /* יציאה מהחשבון ישבה בתחתית המסך הראשי, צמוד לתפריט. מרינה, 11.2026:
             "זה לא אמור להיות שם". עכשיו היא בסוף "עוד הגדרות", רחוק מהאגודל. */
          moreAfter={
            <button onClick={logout} data-testid="logout" className="w-full text-center text-[13px] text-[var(--muted)] py-3">
              יציאה מהחשבון
            </button>
          }
        />
      ) : (
        <>
          {/* כותרת המקטע: חזרה, אייקון ושם. דביקה, כדי שהדרך חזרה תמיד על המסך */}
          <div className="sticky top-0 z-30 h-[54px] flex items-center gap-2 px-gutter bg-[var(--canvas)] border-b border-[var(--line)]">
            {/* -ms-3: אזור הלחיצה נשאר 44px, והחץ עצמו יושב על קו השוליים */}
            <button
              onClick={closeSection}
              aria-label="חזרה לדוכן שלי"
              data-testid="section-back"
              className="w-11 h-11 -ms-3 flex items-center justify-center text-[20px] text-[var(--ink)]"
            >
              →
            </button>
            <span aria-hidden className="inline-flex"><Icon name={SECTIONS[section].icon} size={22} /></span>
            <h1 className="text-[16px] font-bold text-[var(--ink)]">{SECTIONS[section].title}</h1>
          </div>

          <div key={section} className="fx-slide px-gutter py-3 flex flex-col gap-3" data-testid={`section-${section}`}>
            {SECTIONS[section].intro && <p className="text-[12.5px] text-[var(--muted)] leading-relaxed">{SECTIONS[section].intro}</p>}
          {section === "design" && (
            <>
        {/* הדוכן עצמו, ניתן לעריכה במקום.
            אין כאן "תצוגה מקדימה" למעלה ו"שדות" למטה: השם נערך במקום שבו
            הוא מופיע, וכך גם המשפט, התיאור, העיר, התמונה והקאבר. מה שרואים
            זה מה שהקונות יראו, ומתחת המוצרים האמיתיים. */}
        <div>

          <input ref={coverRef} type="file" accept="image/*" hidden
            onChange={(e) => { if (e.target.files?.[0]) onCover(e.target.files[0]); e.target.value = ""; }} />
          <input ref={avatarRef} type="file" accept="image/*" hidden
            onChange={(e) => { if (e.target.files?.[0]) onAvatar(e.target.files[0]); e.target.value = ""; }} />

          <div
            id="identity"
            className="scroll-mt-14 overflow-hidden border border-[var(--line)]"
            style={{ background: storeBackground(t, bgPattern, bgPreview), color: t.ink, fontFamily: lk.font }}
          >
            {/* קאבר */}
            <button
              onClick={() => coverRef.current?.click()}
              disabled={uploading !== null}
              aria-busy={uploading === "cover"}
              data-testid="cover-hero"
              aria-label="החלפת תמונת הקאבר"
              className="block w-full h-28 overflow-hidden relative"
              style={coverPreview ? undefined : { background: coverCss(preset) }}
            >
              {coverPreview && <img src={coverPreview} alt="" className="w-full h-full object-cover" />}
              {uploading === "cover" ? (
                <UploadingVeil />
              ) : (
                <span className="absolute bottom-1.5 left-1.5 bg-black/55 text-white text-[11.5px] px-2 py-1">
                  ✎ קאבר
                </span>
              )}
            </button>

            <div className="px-4 pb-4 -mt-8">
              {/* תמונת פרופיל.
                  ה-overflow-hidden יושב על העטיפה הפנימית ולא על הכפתור:
                  כשהוא היה על הכפתור הוא חתך את תג העיפרון שיוצא מהפינה. */}
              <div className="text-center">
                <button
                  onClick={() => avatarRef.current?.click()}
                  disabled={uploading !== null}
                  aria-label="החלפת תמונת הפרופיל"
                  className="relative inline-block w-16 h-16 align-middle"
                >
                  <span
                    className="flex w-full h-full items-center justify-center text-3xl overflow-hidden"
                    style={{ background: t.surface, border: `2px solid ${t.bg}`, borderRadius: lk.radius }}
                  >
                    {avatarPreview ? <img src={avatarPreview} alt="" className="w-full h-full object-cover" /> : emoji}
                    {uploading === "avatar" && <UploadingVeil small />}
                  </span>
                  <span
                    className="absolute -bottom-1 -left-1 w-5 h-5 flex items-center justify-center text-[11px] bg-[var(--ink)] text-white z-10"
                    style={{ border: "1.5px solid var(--white)" }}
                    aria-hidden
                  >
                    ✎
                  </span>
                </button>
              </div>

              {/* על רקע — אותו לוח קריא שיש בדוכן עצמו, כדי שמה שרואים כאן
                  יהיה בדיוק מה שהקונות יראו */}
              <div
                className={previewBg ? "mt-2 px-2 py-2" : ""}
                style={previewBg ? { ...readablePlate(t), borderRadius: lk.radius } : undefined}
              >
              {/* שם, תיאור ועיר נערכים בדיוק במקום שבו הם מוצגים.
                  בלי קווים מקווקווים ובלי רווחים מיותרים: הכותרת מעל הכרטיס
                  כבר אומרת שאפשר ללחוץ על הכל, והקווים רק הרעישו. */}
              {/* שם הדוכן מקבל עיפרון משלו ולא רק קו תחתון.
                  זה השדה שמחפשים בפועל כשרוצים לשנות משהו, והוא היחיד
                  שנראה בדיוק כמו כותרת של הדוכן — אז הוא צריך לומר
                  במפורש שהוא שדה, כמו הקאבר והתמונה שכבר עושים את זה. */}
              <div className="relative">
                <input
                  value={name}
                  maxLength={40}
                  aria-label="שם הדוכן"
                  placeholder="שם הדוכן שלכם"
                  onChange={(e) => { setName(e.target.value); setDirty(true); }}
                  className="editable editable-quiet block w-full text-center font-bold text-[15px] pe-6"
                  style={{ color: t.ink }}
                />
                <span
                  className="absolute end-0 top-1/2 -translate-y-1/2 text-[12px] opacity-55 pointer-events-none"
                  aria-hidden
                >
                  ✎
                </span>
              </div>
              {/* תיאור אחד ולא שניים. קודם היו כאן גם "משפט אחד עלייך" וגם
                  "כמה מילים על הדוכן", והם נראו כמו שתי הערות שאומרות את אותו
                  דבר. מה שהיה כתוב בתיאור הארוך עולה לכאן בטעינה ונשמר יחד. */}
              <textarea
                value={tagline}
                maxLength={140}
                rows={2}
                aria-label="תיאור הדוכן"
                placeholder="כותבים כאן מה מוכרים בדוכן"
                onChange={(e) => { setTagline(e.target.value); setDirty(true); }}
                className="editable editable-quiet block w-full text-center text-[12px] resize-none leading-snug opacity-85"
                style={{ color: t.ink }}
              />
              <ContactNote text={tagline} className="text-center mt-1" />

              {/* עיר ומשלוחים בשורה אחת, בדיוק כמו בדוכן האמיתי.
                  המשלוחים מופיעים רק כשהם דלוקים, וזו התשובה ל"אם מפעילים,
                  רואים?" — ההדלקה עצמה נמצאת למטה במסך. */}
              <div className="flex items-center justify-center gap-1.5 text-[12px] opacity-75 flex-wrap">
                {/* העיר מוצגת כאן כמו בדוכן האמיתי. בוחרים אותה ב"הפרטים שלי",
                    מרשימת היישובים, ולא מקלידים כאן טקסט חופשי */}
                {localityName(info.cityId) && (
                  <span data-testid="preview-city">
                    <Icon name="pin" size={13} tone="none" className="inline-block align-[-2px] me-0.5" />
                    {localityName(info.cityId)}
                  </span>
                )}
                {info.ships && (
                  <>
                    {localityName(info.cityId) && <span aria-hidden>·</span>}
                    <span>
                      {info.pickup ? "משלוח" : "רק משלוח"}
                      {info.shipping_price !== "" ? ` ₪${formatPrice(parsePrice(info.shipping_price))}` : " בתיאום"}
                    </span>
                  </>
                )}
              </div>

              </div>

              {/* המוצרים האמיתיים */}
              <div className="grid grid-cols-2 gap-2 mt-3">
                {(products.length ? products : [null]).map((p, i) =>
                  p ? (
                    <div key={p.id} className="overflow-hidden"
                      style={{ background: t.surface, border: lk.border(t), borderRadius: lk.radius, boxShadow: lk.shadow(t) }}>
                      <div className="h-20 flex items-center justify-center text-2xl overflow-hidden opacity-90">
                        {mediaUrl(p.poster_key) ?? mediaUrl(p.image_key) ? (
                          <img src={(mediaUrl(p.poster_key) ?? mediaUrl(p.image_key))!} alt="" className="w-full h-full object-cover" />
                        ) : (
                          "🛍️"
                        )}
                      </div>
                      <div className="px-2 pb-2">
                        <div className="text-[12.5px] truncate">{p.name}</div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[12px] font-bold">₪{formatPrice(p.price)}</span>
                          <span className="px-2 py-1 text-[11px] font-bold"
                            style={{ background: t.primary, color: t.onPrimary, borderRadius: lk.radius }}>
                            לסל
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div key={i} className="col-span-2 border border-dashed py-6 text-center text-[12.5px] opacity-60"
                      style={{ borderColor: t.border }}>
                      עוד אין מוצרים בדוכן
                    </div>
                  )
                )}
              </div>
              <a href="/dashboard/products"
                className="block text-center text-[12.5px] underline mt-2.5 opacity-70"
                style={{ color: t.ink }}>
                לעריכת המוצרים
              </a>
            </div>
          </div>

          {/* תמונת פרופיל — מתחת לדוכן. הקאבר עבר לשלב "רקע", ליד רקע הדוכן */}
          <div className="mt-4" data-testid="avatar-picker">
            <div className="text-[12px] font-semibold mb-1.5">תמונת הדוכן</div>
            <div className="flex gap-1.5 flex-wrap">
              <button
                onClick={() => avatarRef.current?.click()}
                disabled={uploading !== null}
                className="h-9 px-2.5 border-[1.5px] border-dashed border-[var(--line)] bg-white text-[12px] font-semibold disabled:opacity-60"
              >
                {uploading === "avatar" ? "מעלים..." : "תמונה שלי"}
              </button>
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => { setEmoji(e); setDirty(true); }}
                  aria-label={`אמוג׳י ${e}`}
                  className={`w-9 h-9 border-[1.5px] bg-white text-lg ${emoji === e && !avatarPreview ? "border-[var(--ink)]" : "border-[var(--line)]"}`}>
                  {e}
                </button>
              ))}
              {avatarPreview && (
                <button onClick={removeAvatar} disabled={uploading !== null} className="text-[12px] underline text-[var(--muted)] px-2">
                  חזרה לאמוג׳י
                </button>
              )}
            </div>
          </div>
        </div>


        {/* ── עיצוב הדוכן ──
            שלוש בחירות עצמאיות, בסדר שבו ילדה חושבת עליהן: קודם צבע, אחר
            כך צורה, ובסוף מה מאחורה. כל לחיצה משנה מיד את הדוכן שלמעלה,
            ו"חזרה לבסיס" מחזירה צורה ורקע בלי לגעת בצבעים שבחרה. */}
        <div id="design" className="scroll-mt-14 flex flex-col gap-4">
          {/* הגופנים של כל הסגנונות — כדי שהאריחים והתצוגה יראו אותם באמת.
              בלי precedence: כשל טעינה צריך להיות שקט, לא שגיאת JS */}

          <div className="flex items-baseline justify-end gap-2 -mb-2">
            {(look || bgPattern) && (
              <button
                onClick={resetDesign}
                data-testid="reset-design"
                className="shrink-0 text-[12px] font-semibold underline text-[var(--muted)] min-h-11 px-1"
              >
                ↺ חזרה לבסיס
              </button>
            )}
          </div>

          {/* ארבע קבוצות העיצוב, כל אחת שורה שנפתחת בלחיצה, עם מה שנבחר עכשיו.
              קודם כל הארבע היו פתוחות יחד: כחמישה מסכים של גלילה (מרינה, 12.2026:
              "תעבור על מסך הדוכן שלי") */}
          <div className="border-y border-[var(--line)]">
            <GroupHead n={1} title="צבעים" value={t.label} open={isOpen(1)} onToggle={() => toggleGroup(1)} />
            <div hidden={!isOpen(1)} data-testid="design-group-1" className="pb-3">
            <div className="grid grid-cols-3 gap-1.5 mt-1.5">
              {(Object.entries(THEMES) as [ThemeKey, (typeof THEMES)[ThemeKey]][]).map(([k, th]) => (
                /* כל ערכה היא כרטיס מוצר קטן ולא ריבועי צבע מופשטים: ככה רואים
                   מראש איך כפתור "הוספה לסל" ייראה בפועל, וזה מה שבאמת משתנה */
                <button key={k} onClick={() => { setTheme(k); setDirty(true); }}
                  aria-label={`ערכת ${th.label}`}
                  aria-pressed={theme === k}
                  className={`border-[1.5px] p-1.5 text-right ${theme === k ? "border-[var(--ink)]" : "border-[var(--line)]"}`}
                  style={{ background: th.bg }}
                >
                  <div className="p-1" style={{ border: th.border, background: th.surface, borderRadius: lk.radius }}>
                    <div className="h-6 flex items-center justify-center text-[13px] opacity-70">🧁</div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[8.5px] font-bold" style={{ color: th.ink }}>₪15</span>
                      <span className="px-1.5 py-[3px] text-[8px] font-bold"
                        style={{ background: th.primary, color: th.onPrimary, borderRadius: lk.radius }}>
                        לסל
                      </span>
                    </div>
                  </div>
                  <span className="block text-[12px] font-medium mt-1.5" style={{ color: th.ink }}>
                    {th.label}
                  </span>
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="border-b border-[var(--line)]">
            <GroupHead n={2} title="סגנון" value={lookOrBase(look).label} open={isOpen(2)} onToggle={() => toggleGroup(2)} />
            <div hidden={!isOpen(2)} data-testid="design-group-2" className="pb-3">
            <span className="block text-[12px] text-[var(--faint)] mb-1">הצורה של הכרטיסים, הכפתורים והכתב</span>
            <div className="grid grid-cols-3 gap-1.5 mt-1.5" data-testid="look-picker">
              {([null, ...LOOK_KEYS] as (LookKey | null)[]).map((k) => {
                const l = lookOrBase(k);
                const on = look === k;
                return (
                  <button key={k ?? "base"} onClick={() => { setLook(k); setDirty(true); }}
                    aria-label={`סגנון ${l.label}`}
                    aria-pressed={on}
                    className={`border-[1.5px] p-1.5 text-right min-h-11 ${on ? "border-[var(--ink)]" : "border-[var(--line)]"}`}
                    style={{ background: t.bg, fontFamily: l.font }}
                  >
                    <div className="p-1 overflow-hidden"
                      style={{ border: l.border(t), background: t.surface, borderRadius: l.radius, boxShadow: l.shadow(t) }}>
                      <div className="h-6 flex items-center justify-center text-[13px] opacity-70">🧸</div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[8.5px] font-bold" style={{ color: t.ink }}>₪15</span>
                        <span className="px-1.5 py-[3px] text-[8px] font-bold"
                          style={{ background: t.primary, color: t.onPrimary, borderRadius: l.radius }}>
                          לסל
                        </span>
                      </div>
                    </div>
                    <span className="block text-[12.5px] font-bold mt-1.5" style={{ color: t.ink }}>{l.label}</span>
                    <span className="block text-[10.5px] leading-tight opacity-80" style={{ color: t.ink }}>{l.hint}</span>
                  </button>
                );
              })}
            </div>
            </div>
          </div>

          <div className="border-b border-[var(--line)]">
            <GroupHead n={3} title="רקע וקאבר" value={bgLabel} open={isOpen(3)} onToggle={() => toggleGroup(3)} />
            <div hidden={!isOpen(3)} data-testid="design-group-3" className="pb-3">
            <span className="block text-[12px] text-[var(--faint)] mb-1">מה שמאחורי המוצרים, והפס בראש הדוכן</span>
            <input ref={bgRef} type="file" accept="image/*" hidden data-testid="bg-upload-input"
              onChange={(e) => { if (e.target.files?.[0]) onBackground(e.target.files[0]); e.target.value = ""; }} />

            {/* תמונה משלה — שורה בולטת משלה ולא עוד אריח בסוף הרשת, שם
                היא נחבאה מתחת לקפל */}
            {bgPreview ? (
              <div className="flex items-stretch gap-2 mt-1.5" data-testid="bg-photo-row">
                <button
                  onClick={() => { setBgPattern("photo"); setDirty(true); }}
                  aria-label="רקע תמונה שלי"
                  aria-pressed={bgPattern === "photo"}
                  className={`relative w-24 h-16 shrink-0 border-2 overflow-hidden ${bgPattern === "photo" ? "border-[var(--ink)]" : "border-[var(--line)]"}`}
                >
                  <img src={bgPreview} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  {uploading === "background" ? <UploadingVeil small /> : bgPattern === "photo" && (
                    <span className="absolute top-1 right-1 bg-[var(--ink)] text-white text-[10px] font-bold px-1.5">✓ נבחר</span>
                  )}
                </button>
                <div className="flex flex-col justify-center gap-1 min-w-0">
                  <span className="text-[12.5px] font-semibold">התמונה שלי</span>
                  <div className="flex gap-3">
                    <button onClick={() => bgRef.current?.click()} disabled={uploading !== null} className="text-[12px] underline text-[var(--muted)] min-h-9">
                      {uploading === "background" ? "מעלים..." : "החלפה"}
                    </button>
                    <button onClick={removeBackground} disabled={uploading !== null} className="text-[12px] underline text-[var(--muted)] min-h-9">
                      הסרה
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={() => bgRef.current?.click()}
                disabled={uploading !== null}
                aria-label="העלאת תמונת רקע"
                className="w-full mt-1.5 min-h-12 border-2 border-dashed border-[var(--line)] bg-white flex items-center justify-center gap-2 text-[13px] font-semibold"
              >
                <Icon name="camera" size={16} tone="none" /> להעלות רקע משלכם
              </button>
            )}

            <div className="text-[12px] text-[var(--faint)] mt-2.5 mb-1.5">או רקע מוכן, בצבעים של הדוכן:</div>
            <div className="grid grid-cols-3 gap-1.5" data-testid="bg-picker">
              <button onClick={() => { setBgPattern(null); setDirty(true); }}
                aria-label="בלי רקע"
                aria-pressed={bgPattern === null}
                className={`h-16 border-2 flex items-end justify-center pb-1 ${bgPattern === null ? "border-[var(--ink)]" : "border-[var(--line)]"}`}
                style={{ background: t.bg }}
              >
                <span className="text-[11px] font-semibold px-1.5" style={{ ...readablePlate(t), color: t.ink }}>בלי</span>
              </button>
              {PATTERN_KEYS.map((k) => (
                <button key={k} onClick={() => { setBgPattern(k); setDirty(true); }}
                  aria-label={`רקע ${PATTERNS[k].label}`}
                  aria-pressed={bgPattern === k}
                  className={`h-16 border-2 flex items-end justify-center pb-1 ${bgPattern === k ? "border-[var(--ink)]" : "border-[var(--line)]"}`}
                  style={{ background: patternCss(k, t) }}
                >
                  <span className="text-[11px] font-semibold px-1.5" style={{ ...readablePlate(t), color: t.ink }}>
                    {PATTERNS[k].label}
                  </span>
                </button>
              ))}
            </div>

            {/* רקע הקאבר — הפס שבראש הדוכן. כאן, ליד רקע הדוכן: שני הרקעים
                באותו מקום, ולא אחד בעיצוב ואחד מתחת לשם */}
            <div className="text-[12px] text-[var(--faint)] mt-4 mb-1.5">והפס בראש הדוכן (קאבר):</div>
            <div className="flex gap-1.5 flex-wrap" data-testid="cover-picker">
              <button
                onClick={() => coverRef.current?.click()}
                disabled={uploading !== null}
                data-testid="cover-upload"
                className="h-8 px-2.5 border-[1.5px] border-dashed border-[var(--line)] bg-white text-[12px] font-semibold disabled:opacity-60"
              >
                {uploading === "cover" ? "מעלים..." : "תמונה שלי"}
              </button>
              {COVERS.map((c) => (
                <button
                  key={c.key}
                  onClick={() => pickPreset(c.key)}
                  aria-label={`קאבר ${c.label}`}
                  className={`w-11 h-8 border-2 ${
                    !coverPreview && preset === c.key ? "border-[var(--ink)]" : "border-[var(--line)]"
                  }`}
                  style={{ background: c.css }}
                />
              ))}
              {coverPreview && (
                <button onClick={removeCover} disabled={uploading !== null} className="text-[12px] underline text-[var(--muted)] px-2">
                  הסרת התמונה
                </button>
              )}
            </div>
            </div>
          </div>

          {/* 4. קטגוריות — אותו עורך שיש בדף המוצרים. כאן כי זה המקום שבו
              מחפשים "עיצוב"; שם כי שם מגדירים את הקטגוריות עצמן. */}
          <div data-testid="settings-categories" className="border-b border-[var(--line)]">
            <GroupHead n={4} title="קטגוריות" value={(store.categories?.length ?? 0) > 0 ? `${store.categories!.length} קטגוריות` : "עוד אין"} open={isOpen(4)} onToggle={() => toggleGroup(4)} />
            <div hidden={!isOpen(4)} data-testid="design-group-4" className="pb-3">
            <span className="block text-[12px] text-[var(--faint)] mb-1">איך נראית שורת הקטגוריות בדוכן</span>
            {(store.categories?.length ?? 0) > 0 ? (
              <>
                <div
                  className="s-look mt-1.5 border border-[var(--line)] pt-3 overflow-hidden"
                  style={{
                    ...(themeCssVars(t) as Record<string, string>),
                    ...lookCssVars(t, look),
                    background: storeBackground(t, bgPattern, bgPreview),
                    color: t.ink,
                    fontFamily: lk.font,
                  }}
                >
                  <CategoryBar
                    categories={store.categories ?? []}
                    active={null}
                    onSelect={() => setCatDesignOpen(true)}
                    layout={layoutOrDefault(store.category_layout)}
                    arrange={arrangeOrDefault(store.category_layout)}
                    fallbackImages={categoryImages}
                    size={sizeOrDefault(store.category_size)}
                    meta={cleanMeta(store.category_meta)}
                  />
                </div>
                <button
                  onClick={() => setCatDesignOpen(true)}
                  data-testid="settings-open-category-designer"
                  className="w-full mt-2 min-h-12 border-2 border-[var(--ink)] bg-white text-[13px] font-bold"
                >
                  🎨 עיצוב הקטגוריות · צורה, גודל, אייקונים ותמונות
                </button>
              </>
            ) : (
              <div className="mt-1.5 bg-white border border-dashed border-[var(--line)] p-3.5 text-[12.5px] text-[var(--muted)] leading-relaxed">
                עוד אין קטגוריות בדוכן. מוסיפים אותן בדף המוצרים, ואז חוזרים לכאן לעצב אותן.
                <a href="/dashboard/products" className="block mt-2 text-[var(--ink)] font-semibold underline">
                  לדף המוצרים
                </a>
              </div>
            )}
            </div>
          </div>
        </div>

            </>
          )}
          {section === "products" && (
            <>
        <div id="products-display" className="scroll-mt-14 flex flex-col gap-4" data-testid="products-display">
          <div>
            <label htmlFor="featured-title" className="block text-[12px] text-[var(--muted)] mb-1.5">
              כותרת לחלק המומלצים
            </label>
            <input
              id="featured-title"
              value={featuredTitle}
              maxLength={40}
              aria-label="כותרת המומלצים"
              placeholder="המומלצים שלי"
              onChange={(e) => { setFeaturedTitle(e.target.value); setDirty(true); }}
              className="w-full border border-[var(--line)] bg-white px-3 py-2.5 text-[13px]"
            />
            <p className="text-[11.5px] text-[var(--faint)] mt-1.5 leading-snug">
              מסמנים ⭐ מומלץ בעריכת מוצר, והוא מופיע בחלק הזה בראש הדוכן.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div>
              <span className="block text-[13px] font-semibold">מוצר שאזל</span>
              <span className="block text-[11.5px] text-[var(--muted)] leading-snug mt-0.5">
                {showSoldOut
                  ? "מופיע בסוף הדוכן עם תווית \"אזל\"."
                  : "יורד מהדוכן לבד, וחוזר כשמוסיפים מלאי. לא צריך למחוק אותו."}
              </span>
            </div>
            <Choice
              value={!showSoldOut}
              onChange={(hide) => { setShowSoldOut(!hide); setDirty(true); }}
              on="להסתיר אותו"
              off="להציג עם 'אזל'"
              label="מה קורה למוצר שאזל"
              testid="show-sold-out-toggle"
            />
          </div>
        </div>

            </>
          )}
          {section === "promo" && (
            <>
        {/* ── הודעה לקונות ──
            המקום היחיד לכתוב "בקנייה מעל ₪50 מקבלים מתנה" היה עד היום
            התיאור, והוא מיועד לספר מה יש בדוכן — לא להכריז על מבצע
            שנגמר בסוף החודש. */}
        <div id="promo" className="scroll-mt-14">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-bold">ההודעה בדוכן</div>
              <p className="text-[12px] text-[var(--muted)] leading-relaxed mt-0.5">
                מופיעה בדוכן מתחת לשם, מעל המוצרים.
              </p>
            </div>

          </div>

          <div className="mt-2.5">
            <Choice
              value={promo.promo_on}
              onChange={(v) => { setPromo({ ...promo, promo_on: v }); setDirty(true); }}
              on="מופיעה בדוכן"
              off="כבויה"
              label="להציג את ההודעה בדוכן"
              testid="promo-toggle"
            />
          </div>

          {/* כבויה = רק הבחירה. השדות מופיעים כשבוחרים "מופיעה בדוכן" —
              שדות פתוחים להודעה כבויה רק בלבלו ("למה לכתוב אם זה לא מופיע?") */}
          {promo.promo_on ? (
            <>
            <label className="block text-[12px] text-[var(--muted)] mt-3 mb-1">כותרת קצרה</label>
            <input
              value={promo.promo_title}
              onChange={(e) => { setPromo({ ...promo, promo_title: e.target.value }); setDirty(true); }}
              placeholder="מבצע החודש"
              aria-label="כותרת ההודעה"
              maxLength={40}
              className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px]"
            />

            <label className="block text-[12px] text-[var(--muted)] mt-2.5 mb-1">מה ההודעה?</label>
            <textarea
              value={promo.promo_text}
              onChange={(e) => { setPromo({ ...promo, promo_text: e.target.value }); setDirty(true); }}
              placeholder="למשל: בקנייה מעל ₪50 מקבלים מחזיק מפתחות מתנה 🎁"
              aria-label="תוכן ההודעה"
              maxLength={180}
              rows={3}
              className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px] resize-none"
            />
            <div className="text-[11.5px] text-[var(--faint)] mt-1 text-start">
              {promo.promo_text.length}/180
            </div>

            {/* תצוגה מקדימה בערכת הנושא של הדוכן — כדי שלא צריך לפרסם
                ואז לבדוק איך זה נראה */}
            {promo.promo_text.trim() && (
              <>
                <div className="text-[12px] text-[var(--muted)] mt-2 mb-1">ככה זה ייראה:</div>
                <div
                  data-testid="promo-preview"
                  className="border-[1.5px] px-3.5 py-3 text-center"
                  style={{ background: t.surface, borderColor: t.primary, color: t.ink }}
                >
                  <div className="text-[12px] font-bold" style={{ color: t.primaryText }}>
                    {promo.promo_title.trim() || "מבצע החודש"}
                  </div>
                  <p className="text-[13.5px] leading-relaxed mt-1 whitespace-pre-line">{promo.promo_text}</p>
                </div>
              </>
            )}
            </>
          ) : (
            promo.promo_text.trim() && (
              <p className="text-[12px] text-[var(--muted)] mt-2.5" data-testid="promo-saved-note">
                יש לכם הודעה שמורה. בוחרים &quot;מופיעה בדוכן&quot; כדי לראות ולערוך אותה.
              </p>
            )
          )}
        </div>

            </>
          )}
          {section === "share" && <ShareSection store={store} onToast={showToast} />}
          {section === "team" && <TeamSection store={store} onToast={showToast} />}
          {isPartner && (OWNER_ONLY_SECTIONS as readonly string[]).includes(section) && (
            <div className="flex flex-col gap-3" data-testid="owner-only">
              <div className="bg-white border border-[var(--line)] p-4 text-center">
                <div className="text-3xl" aria-hidden>🔒</div>
                <div className="text-[15px] font-bold mt-1">את זה משנה רק ראש הדוכן</div>
                <p className="text-[12.5px] text-[var(--muted)] mt-1">מה אתם יכולים לעשות בדוכן:</p>
              </div>
              <RoleGuide who="partner" />
            </div>
          )}
          {section === "app" && <OrderAlerts storeId={store.id} />}
          {section === "coupons" && (
            <div id="coupons" data-testid="seller-coupons">
              <SellerCoupons store={store} />
            </div>
          )}
          {section === "payment" && !isPartner && (
            <>
        {/* איך משלמים לי — הכסף של הילדה. לא קשור לתשלום ההקמה לדוכן. */}
        <div id="payment" className="scroll-mt-14">
          <p className="text-[13px] font-semibold" data-testid="pay-no-fee">הכסף מגיע ישר אליכם או להורים. דוכן לא לוקח עמלה.</p>
          {/* כל אמצעי בשורה משלו. מסמנים ✓ — ומתחתיו נפתח "לאן מעבירים?".
              מה שלא סומן לא מציג שדות (מרינה: "אם לוחצים על הצ'ק בוקס אז
              נפתחת התיבה"). מזומן לא צריך פרטים. */}
          <div className="flex flex-col mt-2.5 border-t border-[var(--line)]">
            {([
              ["payout_bit", "ביט", ""],
              ["payout_paybox", "פייבוקס", ""],
              ["payout_cash", "מזומן", "ביד, במסירה"],
            ] as const).map(([key, label, hint]) => (
              <div key={key} className="border-b border-[var(--line)]">
              <button
                onClick={() => { setPayout({ ...payout, [key]: !payout[key] }); setDirty(true); }}
                aria-pressed={payout[key]}
                className="w-full flex items-center gap-3 px-1 py-3 text-right min-h-12"
              >
                <span className={`w-5 h-5 shrink-0 flex items-center justify-center text-[12px] ${
                  payout[key] ? "bg-[var(--ink)] text-white" : "border-[1.5px] border-[#C9C2B6] bg-white"
                }`}>
                  {payout[key] ? "✓" : ""}
                </span>
                <span className="text-[14px] font-medium flex-1">{label}</span>
                <span className="text-[12px] text-[var(--muted)]">{hint}</span>
              </button>
              {key === "payout_bit" && payout.payout_bit && (
                <div className="px-1 pb-3" data-testid="bit-details">
                  <label className="block text-[13px] font-semibold">לאיזה ביט מעבירים?</label>
                  <p className="text-[12px] text-[var(--muted)] mb-1.5">לרוב זה הביט של אמא או אבא. שואלים אותם קודם.</p>
                  <input
                    value={payout.payout_bit_phone ?? ""}
                    onChange={(e) => { setPayout({ ...payout, payout_bit_phone: e.target.value }); setDirty(true); }}
                    placeholder="050-1234567"
                    aria-label="מספר ביט"
                    inputMode="tel"
                    dir="ltr"
                    maxLength={14}
                    className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px] text-right"
                  />
                  {!!payout.payout_bit_phone?.trim() && !isPayPhone(payout.payout_bit_phone) && (
                    <p className="text-[12px] text-[var(--danger)] mt-1">זה לא נראה כמו מספר נייד ישראלי.</p>
                  )}
                  <input
                    value={payout.payout_bit_link ?? ""}
                    onChange={(e) => { setPayout({ ...payout, payout_bit_link: e.target.value }); setDirty(true); }}
                    placeholder="לינק מביט (לא חובה)"
                    aria-label="לינק ביט"
                    dir="ltr"
                    maxLength={200}
                    className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px] text-right mt-1.5"
                  />
                  {!!payout.payout_bit_link?.trim() && !isBitLink(payout.payout_bit_link.trim()) && (
                    <p className="text-[12px] text-[var(--danger)] mt-1">
                      זה לא נראה כמו לינק של ביט. מטעמי בטיחות אפשר להדביק כאן רק לינק של ביט.
                    </p>
                  )}
                  <PayDetailsMissing
                    method="ביט"
                    testid="bit-missing"
                    show={!payout.payout_bit_phone?.trim() && !payout.payout_bit_link?.trim()}
                    myPhone={localPhone(phone)}
                    onUseMine={(v) => { setPayout({ ...payout, payout_bit_phone: v }); setDirty(true); }}
                  />
                </div>
              )}
              {key === "payout_paybox" && payout.payout_paybox && (
                <div className="px-1 pb-3" data-testid="paybox-details">
                  <label className="block text-[13px] font-semibold">לאיזה פייבוקס מעבירים?</label>
                  <p className="text-[12px] text-[var(--muted)] mb-1.5">לרוב זה הפייבוקס של אמא או אבא. שואלים אותם קודם.</p>
                  <input
                    value={payout.payout_paybox_phone ?? ""}
                    onChange={(e) => { setPayout({ ...payout, payout_paybox_phone: e.target.value }); setDirty(true); }}
                    placeholder="052-7654321"
                    aria-label="מספר פייבוקס"
                    inputMode="tel"
                    dir="ltr"
                    maxLength={14}
                    className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px] text-right"
                  />
                  {!!payout.payout_paybox_phone?.trim() && !isPayPhone(payout.payout_paybox_phone) && (
                    <p className="text-[12px] text-[var(--danger)] mt-1">זה לא נראה כמו מספר נייד ישראלי.</p>
                  )}
                  <input
                    value={payout.payout_paybox_link ?? ""}
                    onChange={(e) => { setPayout({ ...payout, payout_paybox_link: e.target.value }); setDirty(true); }}
                    placeholder="לינק מפייבוקס (לא חובה)"
                    aria-label="לינק פייבוקס"
                    dir="ltr"
                    maxLength={200}
                    className="w-full border border-[var(--line)] px-3 py-2.5 text-[13px] text-right mt-1.5"
                  />
                  {!!payout.payout_paybox_link?.trim() && !isPayboxLink(payout.payout_paybox_link.trim()) && (
                    <p className="text-[12px] text-[var(--danger)] mt-1">
                      זה לא נראה כמו לינק של פייבוקס. מטעמי בטיחות אפשר להדביק כאן רק לינק של פייבוקס.
                    </p>
                  )}
                  <PayDetailsMissing
                    method="פייבוקס"
                    testid="paybox-missing"
                    show={!payout.payout_paybox_phone?.trim() && !payout.payout_paybox_link?.trim()}
                    myPhone={localPhone(phone)}
                    onUseMine={(v) => { setPayout({ ...payout, payout_paybox_phone: v }); setDirty(true); }}
                  />
                </div>
              )}
              </div>
            ))}
          </div>
          {/* אופציה שלישית: בלי מספר ובלי לינק — סוגרים את התשלום בשיחה.
              הכפתור אצל הקונה נפתח עם הודעה מוכנה על ההזמנה והסכום. */}
          <button
            onClick={() => { setPayout({ ...payout, payout_whatsapp: !payout.payout_whatsapp }); setDirty(true); }}
            aria-pressed={payout.payout_whatsapp}
            aria-label="לסגור תשלום בוואטסאפ"
            className="w-full flex items-center gap-3 border-b border-[var(--line)] px-1 py-3 text-right min-h-12"
          >
            <span className={`w-5 h-5 shrink-0 border-[1.5px] flex items-center justify-center text-[12px] ${
              payout.payout_whatsapp ? "bg-[var(--ink)] border-[var(--ink)] text-white" : "border-[#C9C2B6] bg-white"
            }`} aria-hidden>{payout.payout_whatsapp ? "✓" : ""}</span>
            <span className="flex-1">
              <span className="block text-[14px] font-medium">מסכמים בוואטסאפ</span>
              <span className="block text-[12px] text-[var(--muted)] mt-0.5">מדברים עם הקונה ומחליטים יחד</span>
            </span>
          </button>

          {/* "הערה לקונה" ירדה: היא נדחפה לתוך הודעת הוואטסאפ בלי שהיה
              ברור איפה היא מופיעה, ורוב מה שנכתב בה היה מספר טלפון —
              בדיוק מה שאסור שיישב בהודעה. */}
          {!payout.payout_bit && !payout.payout_paybox && !payout.payout_cash && (
            <p className="text-[12px] text-[var(--warn-ink)] mt-1.5">
              עוד לא סימנתם. הקונים ישאלו אתכם בוואטסאפ איך לשלם.
            </p>
          )}
        </div>

            </>
          )}
          {section === "shipping" && (
            <>
        {/* שתי דרכים, כל אחת עם הדלקה וכיבוי משלה (0082). אחת לפחות נשארת דלוקה */}
        <p className="text-[13.5px] mb-4" data-testid="delivery-summary">
          {info.ships && info.pickup ? "הקונים בוחרים: משלוח או איסוף עצמי." : info.ships ? "הקונים מקבלים רק במשלוח." : "הקונים מקבלים רק באיסוף עצמי."}
        </p>
        <div>
          <div className="text-[14px] font-bold mb-2">משלוח</div>
          <Choice
            value={info.ships}
            onChange={(v) => setWays(v, info.pickup)}
            on="יש"
            off="אין"
            label="יש משלוחים"
            testid="ships-choice"
          />
          {info.ships && (
            <>
              <label className="block text-[12.5px] text-[var(--muted)] mt-3 mb-1">כמה עולה המשלוח? (₪)</label>
              <input
                value={info.shipping_price}
                onChange={(e) => { setInfo({ ...info, shipping_price: typedPrice(e.target.value, 3) }); setDirty(true); }}
                inputMode="decimal"
                placeholder="למשל: 15"
                maxLength={6}
                aria-label="מחיר משלוח"
                className="w-full border border-[var(--line)] px-3 py-2.5 text-[14px]"
              />
              <p className="text-[12px] text-[var(--muted)] mt-1">
                {info.shipping_price !== "" && (parsePrice(info.shipping_price) ?? 0) > 0
                  ? `נוסף לבד לסכום. הזמנה של ₪40 = ₪${formatPrice(40 + (parsePrice(info.shipping_price) ?? 0))} כולל משלוח.`
                  : "ריק? מסכמים את המחיר עם הקונים בוואטסאפ."}
              </p>
              <label className="block text-[12.5px] text-[var(--muted)] mt-3 mb-1">איך שולחים ולאן</label>
              <textarea
                value={info.shipping_note}
                onChange={(e) => { setInfo({ ...info, shipping_note: e.target.value }); setDirty(true); }}
                placeholder="בדואר לכל הארץ, מגיע תוך שבוע"
                maxLength={200}
                rows={2}
                aria-label="פרטי משלוח"
                className="w-full border border-[var(--line)] px-3 py-2.5 text-[14px] resize-none"
              />
            </>
          )}
        </div>
        <div className="border-t border-[var(--line)] mt-5 pt-5">
          <div className="text-[14px] font-bold mb-2">איסוף עצמי</div>
          <Choice
            value={info.pickup}
            onChange={(v) => setWays(info.ships, v)}
            on="יש"
            off="אין"
            label="יש איסוף עצמי"
            testid="pickup-choice"
          />
          {info.pickup && (
            <>
              <label className="block text-[12.5px] text-[var(--muted)] mt-3 mb-1">מאיפה אוספים?</label>
              <input
                value={info.pickup_note}
                onChange={(e) => {
                  const v = e.target.value;
                  setPlaceDigits(/\d/.test(v));
                  setInfo({ ...info, pickup_note: v.replace(/\d/g, "") });
                  setDirty(true);
                }}
                placeholder="למשל: ליד הספרייה, בכניסה לקניון"
                maxLength={80}
                aria-label="מאיפה אוספים"
                className="w-full border border-[var(--line)] px-3 py-2.5 text-[14px]"
              />
              {placeDigits ? (
                <p role="alert" className="text-[12px] text-[var(--danger)] mt-1">בלי מספרים כאן. כתובת וטלפון מוסרים רק בוואטסאפ.</p>
              ) : (
                <p className="text-[12px] text-[var(--muted)] mt-1">מקום ציבורי, לא הכתובת של הבית. הקונים רואים אותו רק אחרי שהזמינו.</p>
              )}
            </>
          )}
        </div>

            </>
          )}
          {section === "order" && (
            <>
        {/* איך ההזמנה מגיעה אליך */}
        <div id="order-msg" className="scroll-mt-14">
          <ol className="text-[12.5px] text-[var(--muted)] leading-relaxed flex flex-col gap-1">
            <li>1. הקונים בוחרים מוצרים בדוכן ולוחצים "שליחת ההזמנה".</li>
            <li>2. ההזמנה מופיעה אצלכם בלשונית "הזמנות".</li>
            <li>3. אם הם רוצים לדבר איתכם, הם לוחצים על כפתור הוואטסאפ, וההודעה כבר כתובה בשבילם.</li>
          </ol>
          <p className="text-[12.5px] text-[var(--muted)] leading-relaxed mt-2">
            ככה נראית ההודעה. שם הקונה ומספר ההזמנה בשורה הראשונה, כך שכבר
            ברשימת השיחות רואים איזו הודעה שייכת לאיזו הזמנה:
          </p>
          {/* בלי "שורת פתיחה" ו"שורת סיום": שתי תיבות שביקשו טקסט לפני
              שבכלל היה ברור מה ההודעה, וההודעה מסתדרת מצוין בלעדיהן. */}
          <div className="mt-2 bg-[var(--canvas)] border border-[var(--line)] p-3 text-[12.5px] leading-relaxed whitespace-pre-line">
            {`היי! 👋 אני נועה · הזמנה #7
ראיתי את הדוכן שלך ואני רוצה להזמין:

• סקוויש אבוקדו × 1 · ₪18
• צמיד קשת × 2 · ₪30

${totalLines(48, info.ships ? parsePrice(info.shipping_price) ?? 0 : 0)}${shipExampleLine ? `\n${shipExampleLine}` : ""}${payExampleLine ? `\n${payExampleLine}` : ""}`}
          </div>
          <p className="text-[12px] text-[var(--muted)] mt-2 leading-relaxed">
            {payLabels.length
              ? `בהזמנה הקונים בוחרים מתוך מה שסימנתם ב"איך משלמים לי" (${payLabels.join(" / ")}), ומה שנבחר מופיע בהודעה.`
              : "עוד לא סומן איך משלמים לכם, אז אין שורת תשלום בהודעה."}
          </p>
        </div>

            </>
          )}
          {section === "details" && !isPartner && (
            <>
        {/* שלושת הפרטים שאינם חלק מהתצוגה של הדוכן, בכרטיס אחד.
            הטלפון ישב קודם לבדו באמצע המסך עם רווחים גדולים סביבו ובלי
            להסביר למה הוא שם. העיר מופיעה כאן וגם על הדוכן למעלה, ושתי
            התיבות קשורות לאותו ערך — מה שמקלידים בזו מתעדכן בזו. */}
        <div id="about" className="scroll-mt-14 flex flex-col gap-5">
          <div>
            <label className="block text-[13px] font-semibold mb-1">הוואטסאפ שלכם</label>
            {store && !store.contact_phone ? (
              <p className="text-[14px]" data-testid="no-number">את המספר מוסיפים יחד עם ההורים, <a href="/activate" className="underline">כשפותחים את הדוכן</a>.</p>
            ) : (<>
            <input
              value={phone}
              inputMode="tel"
              dir="ltr"
              aria-label="טלפון וואטסאפ"
              onChange={(e) => { setPhone(e.target.value); setDirty(true); }}
              className="w-full border border-[var(--line)] bg-white px-3 py-2.5 text-[14px] text-right text-[var(--ink)]"
            />
            <p className="text-[12px] text-[var(--muted)] mt-1">
              לכאן מגיעות ההזמנות.{" "}
              {normalizePhone(phone) && (
                <a
                  href={`https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent("בדיקה מהדוכן")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--ok-ink)] underline"
                >
                  לבדוק שזה המספר הנכון
                </a>
              )}
            </p>
            </>)}
          </div>

          <div>
            <CityPicker
              label="העיר שלכם"
              labelClassName="block text-[13px] font-semibold mb-1"
              value={info.cityId}
              onChange={(id) => { setInfo((cur) => ({ ...cur, cityId: id })); setDirty(true); }}
            />
            <p className="text-[12px] text-[var(--muted)] mt-1">מופיעה בדוכן. כתובת לא צריך.</p>
          </div>

          <div>
            <label className="block text-[13px] font-semibold mb-1">גיל</label>
            <input
              value={info.age}
              onChange={(e) => { setInfo({ ...info, age: e.target.value.replace(/\D/g, "").slice(0, 2) }); setDirty(true); }}
              placeholder="11"
              inputMode="numeric"
              maxLength={2}
              aria-label="גיל"
              className="w-24 border border-[var(--line)] px-3 py-2.5 text-[14px]"
            />
            <p className="text-[12px] text-[var(--muted)] mt-1">רק אנחנו רואים. לא מופיע בדוכן.</p>
          </div>
        </div>

            </>
          )}
          </div>
        </>
      )}

      {catDesignOpen && (
        <CategoryDesigner
          store={store}
          onClose={() => setCatDesignOpen(false)}
          onSaved={(patch) => {
            setStore({ ...store, ...patch });
            setCatDesignOpen(false);
            showToast("עיצוב הקטגוריות נשמר");
          }}
        />
      )}

      {/* הכפתור ישב פעם בתחתית הדף הארוך — מי ששינתה את השם למעלה לא
          ידעה שיש בכלל מה ללחוץ, ריעננה, והשינוי נעלם. עכשיו הוא צף
          מעל שורת הניווט ברגע שיש שינוי, תמיד על המסך. */}
      {dirty && (
        <Dock>
        <div data-bottom-bar className="bg-[var(--canvas)] border-t border-[var(--line)] px-gutter py-2.5">
          <button
            data-testid="save-settings"
            onClick={save}
            className="w-full bg-[var(--ink)] text-white py-3 text-sm font-bold"
          >
            שמירת שינויים
          </button>
        </div>
        </Dock>
      )}


      {toast && (
        <div className="fixed bottom-24 right-1/2 translate-x-1/2 bg-[var(--ink)] text-white px-4 py-2.5 text-[13px] z-[90]">
          {toast}
        </div>
      )}
    </div>
  );
}

/** 05XXXXXXXX מהמספר שבשדה הוואטסאפ, או null אם הוא לא נייד ישראלי תקין */
function localPhone(raw: string): string | null {
  const n = normalizePhone(raw);
  return n && /^9725\d{8}$/.test(n) ? "0" + n.slice(3) : null;
}

/**
 * ביט/פייבוקס מסומן בלי מספר ובלי לינק: הקונים לא יכולים לשלם ישר, והם
 * מקבלים כפתור "לקבל את פרטי הביט בוואטסאפ" — בדיוק המסך שבלבל קונה
 * (מרינה: "בהזמנה סימנתי שאני רוצה לשלם בביט והופיע לי ככה").
 * לחיצה אחת ממלאת את מספר הוואטסאפ — אבל רק בלחיצה: המספר הזה לא נחשף
 * לקונים אם לא בחרו בזה במפורש.
 */
function PayDetailsMissing({
  method, testid, show, myPhone, onUseMine,
}: {
  method: string; testid: string; show: boolean; myPhone: string | null; onUseMine: (v: string) => void;
}) {
  if (!show) return null;
  return (
    <div className="mt-2 bg-[var(--warn-bg)] text-[var(--warn-ink)] px-3 py-2.5" data-testid={testid}>
      <p className="text-[12.5px] font-bold leading-snug">חסר מספר ל{method}</p>
      <p className="text-[12px] mt-0.5 leading-relaxed">בלי מספר, הקונים לא יוכלו לשלם ישר. אפשר לכתוב את המספר של ההורה.</p>
      {myPhone && (
        <button
          type="button"
          onClick={() => onUseMine(myPhone)}
          data-testid={`${testid}-use-mine`}
          className="mt-1 text-[12.5px] font-bold underline"
        >
          יש {method} על מספר הוואטסאפ, <bdi dir="ltr">{myPhone.slice(0, 3)}-{myPhone.slice(3)}</bdi>
        </button>
      )}
    </div>
  );
}

/** שכבה על תמונה שעולה עכשיו: התמונה כבר נראית, וברור שהיא עוד בדרך. */
function UploadingVeil({ small = false }: { small?: boolean }) {
  return (
    <span
      className="absolute inset-0 flex items-center justify-center bg-black/40 text-white font-semibold"
      style={{ fontSize: small ? 11 : 13 }}
      role="status"
      data-testid="uploading-veil"
    >
      מעלים...
    </span>
  );
}

/** שורת קבוצה בעיצוב הדוכן: מספר, שם, מה נבחר עכשיו, ולחיצה פותחת */
function GroupHead({ n, title, value, open, onToggle }: { n: number; title: string; value: string; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      data-testid={`design-group-head-${n}`}
      className="w-full min-h-14 flex items-center gap-3 text-right"
    >
      <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-[var(--ink)] text-white text-[12px] font-bold">{n}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14px] font-bold">{title}</span>
        <span className="block text-[12px] text-[var(--muted)] truncate">{value}</span>
      </span>
      <span className="text-[12px] text-[var(--muted)] shrink-0">{open ? "סגירה" : "לשנות"}</span>
    </button>
  );
}
