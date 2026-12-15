"use client";

// העלאה ל-R2 דרך presigned URL מ-/api/upload. השרת מאמת בעלות ומכסה.

/**
 * סוג הקובץ כפי שהשרת מצפה לראות אותו.
 *
 * שתי מלכודות אמיתיות מהטלפון:
 * 1. סרטון מגלריית אייפון הוא video/quicktime ולא video/mp4. המכל הוא
 *    QuickTime אבל הווידאו בפנים הוא H.264 — בדיוק מה ש-mp4 מכיל — ולכן
 *    הוא מנוגן בכל מקום. בלי ההמרה כאן, כל סרטון מהגלריה נדחה.
 * 2. MediaRecorder מחזיר לפעמים 'video/mp4;codecs=avc1.42E01E', והשוואה
 *    לרשימה סגורה נכשלת על הזנב.
 */
function normalizeType(raw: string): string {
  const base = (raw || "").split(";")[0].trim().toLowerCase();
  if (base === "video/quicktime" || base === "video/x-m4v" || base === "video/3gpp") return "video/mp4";
  if (base === "image/jpg") return "image/jpeg";
  return base;
}

/**
 * בלי תקרת זמן, קליטה שנתקעת באמצע משאירה את ההעלאה "מעלים..." לנצח:
 * fetch לא מוותר לבד. אחרי התקרה הילדה מקבלת הודעה ויכולה לנסות שוב.
 */
function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortController === "undefined") return undefined;
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException("timeout", "TimeoutError")), ms);
  return c.signal;
}

function isTimeout(e: unknown): boolean {
  const n = (e as { name?: string } | null)?.name;
  return n === "TimeoutError" || n === "AbortError";
}

export async function uploadBlob(
  kind: "image" | "video" | "poster" | "cover" | "avatar" | "background" | "category" | "squish" | "squish-video" | "squish-poster",
  blob: Blob,
  storeId?: string
): Promise<{ key: string } | { error: string }> {
  const contentType = normalizeType(blob.type) || "application/octet-stream";
  // הכתובת נחתמת עם סוג הקובץ, ולכן ה-PUT חייב לשלוח בדיוק את אותו סוג.
  // עוטפים מחדש רק כשבאמת שינינו משהו.
  const body = contentType === blob.type ? blob : new Blob([blob], { type: contentType });

  let data: { url?: string; key?: string; error?: string };
  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, contentType, bytes: body.size, storeId }),
      signal: timeoutSignal(20_000),
    });
    data = await res.json();
    if (!res.ok) return { error: data.error ?? "ההעלאה נכשלה" };
  } catch (e) {
    if (isTimeout(e)) return { error: "האינטרנט איטי מדי כרגע, לנסות שוב" };
    return { error: "אין חיבור לאינטרנט, לנסות שוב" };
  }
  if (!data.url || !data.key) return { error: "ההעלאה נכשלה, לנסות שוב" };

  // כישלון CORS לא מחזיר תשובה עם סטטוס — הוא *זורק*. בלי ה-try הזה ההבטחה
  // נדחית בשקט, הילדה לא רואה כלום, וזה נראה כאילו הכפתור לא עובד.
  try {
    const put = await fetch(data.url, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body,
      // 45 שניות ועוד 8 לכל מגה: תמונה בקליטה חלשה עוברת, סרטון כבד מקבל זמן
      signal: timeoutSignal(45_000 + Math.ceil(body.size / 1_048_576) * 8_000),
    });
    if (!put.ok) return { error: `ההעלאה נכשלה (${put.status}), לנסות שוב` };
  } catch (e) {
    if (isTimeout(e)) return { error: "האינטרנט איטי מדי כרגע, לנסות שוב" };
    return { error: "ההעלאה נחסמה. אם זה חוזר, זו הגדרת האחסון, כדאי לספר למרינה." };
  }
  return { key: data.key };
}
