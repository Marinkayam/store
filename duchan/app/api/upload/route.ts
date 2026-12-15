import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { canManage } from "@/lib/team";
import { presignedUpload } from "@/lib/r2";
import { recountSquishMedia } from "@/lib/media-usage";
import { QUOTAS } from "@/lib/quotas";

// POST /api/upload  { kind: 'image'|'video'|'poster'|'cover', contentType, bytes }
// השרת מאמת בעלות ומכסה לפני שהוא חותם, ומעדכן media_bytes.

const EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg", // ספארי ישן לא מקודד webp, הקנבס נופל ל-JPEG
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const IMAGE_TYPES = ["image/webp", "image/jpeg"];

/**
 * שמירת מקום במכסה, אטומית, *לפני* החתימה.
 *
 * קודם המונה נקרא, הלינק נחתם, ורק אז נכתב "ישן + חדש" — כמה העלאות
 * במקביל (העלאה מרובה) עברו כולן את אותה בדיקה ועקפו את התקרה. עכשיו
 * העדכון עובר רק אם המונה עדיין מה שקראנו; אם מישהו הקדים, קוראים שוב
 * ובודקים מחדש.
 */
async function reserveMedia(
  db: ReturnType<typeof supabaseAdmin>,
  table: "stores" | "squish_profiles",
  id: string,
  stored: number,
  base: number,
  bytes: number,
  cap: number
): Promise<boolean> {
  for (let i = 0; i < 6; i++) {
    if (base + bytes > cap) return false;
    const { data } = await db
      .from(table)
      .update({ media_bytes: base + bytes })
      .eq("id", id)
      .eq("media_bytes", stored)
      .select("id");
    if (data?.length) return true;
    const { data: cur } = await db.from(table).select("media_bytes").eq("id", id).maybeSingle();
    if (!cur) return false;
    stored = (cur as { media_bytes: number }).media_bytes;
    base = stored;
  }
  return false;
}

export async function POST(req: NextRequest) {
  const supa = await supabaseServer();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "לא מחוברים. צריך להיכנס שוב" }, { status: 401 });

  let body: { kind?: string; contentType?: string; bytes?: number; storeId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }

  const { kind, contentType, bytes, storeId } = body;
  if (
    !kind || !["image", "video", "poster", "cover", "avatar", "background", "category", "squish", "squish-video", "squish-poster"].includes(kind) ||
    !contentType || !(contentType in EXT) ||
    !bytes || bytes <= 0 || bytes > QUOTAS.maxUploadBytes
  ) {
    // הסוג נכנס להודעה בכוונה: "קובץ לא נתמך" בלי פרטים שלח אותנו לחפש
    // באפלה כשסרטוני אייפון (video/quicktime) נדחו כולם.
    return NextResponse.json(
      { error: `קובץ לא נתמך${contentType ? ` (${contentType})` : ""}` },
      { status: 400 }
    );
  }
  // "squish-video" הוא וידאו לכל דבר. בלי החרגה מפורשת הוא נופל כאן
  // על כך שהוא לא תמונה, והסרטון נשמט בשקט מהפריט.
  const isVideoKind = kind === "video" || kind === "squish-video";
  if (!isVideoKind && !IMAGE_TYPES.includes(contentType)) {
    return NextResponse.json({ error: "תמונות חייבות לעבור עיבוד באפליקציה" }, { status: 400 });
  }

  const db = supabaseAdmin();

  /**
   * סקוויש קלאב מעלה מול פרופיל האוסף ולא מול חנות.
   *
   * עד כאן המסלול היחיד היה "מצא חנות של המשתמשת", ולכן אספנית שאין לה
   * דוכן לא יכלה להעלות כלום. המכסה נספרת בנפרד על squish_profiles, כדי
   * שאוסף לא יאכל את המקום של החנות ולהפך.
   */
  if (kind.startsWith("squish")) {
    /**
     * ולידציה בשרת, לא רק בדפדפן.
     *
     * הבדיקה בקליינט (validateGalleryVideo) קיימת כדי לתת הודעה מיידית,
     * אבל היא רצה בקוד שאפשר לעקוף. החתימה נותנת הרשאת כתיבה לאחסון,
     * ולכן התנאים נאכפים כאן: רק סוגי וידאו מוכרים, ותקרת גודל נפרדת
     * שמתאימה לחמש שניות ב-1.5Mbps ולא ל-25MB של גלריה.
     *
     * משך הסרטון עצמו לא נקרא כאן — השרת חותם לפני שהקובץ קיים. התקרה
     * הזו היא הפרוקסי המעשי לאורך, והפוסטר נוצר בקליינט מהפריים הראשון.
     */
    if (kind === "squish-video") {
      if (!["video/mp4", "video/webm"].includes(contentType)) {
        return NextResponse.json({ error: "אפשר להעלות רק סרטון mp4 או webm" }, { status: 400 });
      }
      if (bytes > 12 * 1024 * 1024) {
        return NextResponse.json({ error: "הסרטון ארוך או כבד מדי, עד 5 שניות" }, { status: 413 });
      }
    } else if (!IMAGE_TYPES.includes(contentType)) {
      return NextResponse.json({ error: "תמונות חייבות לעבור עיבוד באפליקציה" }, { status: 400 });
    }

    /* העמודה החדשה עשויה עוד לא להיות בפרודקשן — עמודה חסרה לא מפילה העלאות */
    type QuotaRow = { id: string; media_bytes: number; media_quota_bytes?: number | null };
    type QuotaResult = { data: QuotaRow[] | null; error: { message: string } | null };
    let { data: profiles, error } = (await db
      .from("squish_profiles")
      .select("id, media_bytes, media_quota_bytes")
      .eq("user_id", user.id)
      .limit(1)) as unknown as QuotaResult;
    if (error) {
      ({ data: profiles, error } = (await db
        .from("squish_profiles")
        .select("id, media_bytes")
        .eq("user_id", user.id)
        .limit(1)) as unknown as QuotaResult);
    }
    if (error) {
      console.error("[upload] squish profile lookup failed:", error.message);
      return NextResponse.json({ error: "לא הצלחנו לאמת את האוסף" }, { status: 500 });
    }
    const profile = profiles?.[0];
    if (!profile) return NextResponse.json({ error: "עוד אין לך אוסף" }, { status: 404 });
    /* תקרה פר-אוסף כשהמנהלת הגדילה, אחרת הגלובלית */
    const squishCap = profile.media_quota_bytes ?? QUOTAS.mediaBytesPerStore;
    const squishStored = profile.media_bytes;
    if (profile.media_bytes + bytes > squishCap) {
      /* המונה רק עולה בהעלאות — החלפות ומחיקות לא הורידו אותו, והמכסה
         "נסתמה" מרוח. לפני שמסרבים, סופרים את האמת מהאחסון עצמו. */
      const fresh = await recountSquishMedia(db, profile.id, user.id);
      if (fresh === null || fresh + bytes > squishCap) {
        return NextResponse.json(
          { error: "נגמר המקום באוסף, אפשר למחוק סרטון ישן כדי לפנות" },
          { status: 413 }
        );
      }
      profile.media_bytes = fresh;
    }
    if (!(await reserveMedia(db, "squish_profiles", profile.id, squishStored, profile.media_bytes, bytes, squishCap))) {
      return NextResponse.json(
        { error: "נגמר המקום באוסף, אפשר למחוק סרטון ישן כדי לפנות" },
        { status: 413 }
      );
    }
    const squishKey = `squish/items/${profile.id}/${randomUUID()}.${EXT[contentType]}`;
    const squishUrl = await presignedUpload(squishKey, contentType, bytes);
    return NextResponse.json({ url: squishUrl, key: squishKey });
  }

  // storeId מפורש כשיש יותר מחנות אחת לחשבון — אחרת ההעלאה נוחתת בחנות הלא נכונה.
  // הבעלות נאכפת כאן בכל מקרה.
  type StoreRow = { id: string; media_bytes: number; media_quota_bytes?: number | null };
  const storeSelect = async (cols: string) => {
    // עם storeId — כל דוכן שאני מנהל/ת (ראש או שותף/ה, נבדק מיד אחרי);
    // בלי — הדוכן הראשון שאני ראש שלו (התנהגות ותיקה)
    let q = db.from("stores").select(cols);
    q = storeId ? q.eq("id", storeId) : q.eq("owner_id", user.id).order("created_at", { ascending: true });
    return (await q.limit(1)) as unknown as { data: StoreRow[] | null; error: { message: string } | null };
  };
  /* העמודה החדשה עשויה עוד לא להיות בפרודקשן — עמודה חסרה לא מפילה העלאות */
  let { data: stores, error: storesErr } = await storeSelect("id, media_bytes, media_quota_bytes");
  if (storesErr) ({ data: stores } = await storeSelect("id, media_bytes"));
  const store = stores?.[0];
  if (!store) return NextResponse.json({ error: "אין לכם דוכן עדיין" }, { status: 404 });
  if (storeId && !(await canManage(db, store.id, user.id))) {
    return NextResponse.json({ error: "אין לכם דוכן עדיין" }, { status: 404 });
  }

  /* בלי תקרה לדוכן. מרינה, 11.2026: "אל תגביל מוכרים בכמויות של מוצרים".
     התקרה (50MB) נגמרה אחרי כמה מאות תמונות. האחסון ב-R2 זול וה-egress
     חינם, ונשארת רק מגבלת הגודל לקובץ אחד (maxUploadBytes). המונה
     media_bytes ממשיך לרוץ, כדי שבחמ"ל יראו כמה כל דוכן תופס. */
  /* מפתח חדש בכל העלאה, גם לקאבר ולתמונת הדוכן. קודם הם נשמרו בכתובת
     קבועה (cover.webp), וה-CDN מחזיק עותק 4 שעות: מי שהחליפה קאבר ראתה
     בדוכן את הישן, וחשבה שההעלאה לא עבדה. מפתחות ישנים נשארים תקינים. */
  const key =
    kind === "cover"
      ? `${store.id}/cover/${randomUUID()}.${EXT[contentType]}`
      : kind === "avatar"
        ? `${store.id}/avatar/${randomUUID()}.${EXT[contentType]}`
        : kind === "background"
          ? `${store.id}/bg/${randomUUID()}.${EXT[contentType]}`
          : kind === "category"
            ? `${store.id}/cat/${randomUUID()}.${EXT[contentType]}`
            : `${store.id}/products/${randomUUID()}.${EXT[contentType]}`;

  // סופרים את המקום לפני החתימה (בלי תקרה, רק כדי לדעת כמה הדוכן תופס)
  await reserveMedia(db, "stores", store.id, store.media_bytes, store.media_bytes, bytes, Number.POSITIVE_INFINITY);

  const url = await presignedUpload(key, contentType, bytes);
  return NextResponse.json({ url, key });
}
