import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "./supabase/admin";
import { normalizePhone } from "./phone";

/**
 * קוד סודי בן 4 ספרות (0081). הקוד עצמו לא נשמר, גם אנחנו לא רואות אותו:
 * scrypt עם מלח לכל חשבון, ועם מפתח השרת, כך שגיבוי שדלף לא מספיק לניחוש.
 */
export const PIN_LEN = 4;

function derive(pin: string, salt: string): Buffer {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY חסר");
  const peppered = createHmac("sha256", secret).update(`pin:${pin}`).digest();
  return scryptSync(peppered, salt, 32);
}

export function hashPin(pin: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: derive(pin, salt).toString("hex") };
}

export function pinMatches(pin: string, salt: string, hash: string): boolean {
  const a = derive(pin, salt);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** קודים שמנחשים ראשונים: 1111, 1234, 4321, 1212, 2580, וארבע הספרות האחרונות של הטלפון */
export function weakPin(pin: string, phones: string[]): boolean {
  if (/^(\d)\1{3}$/.test(pin)) return true;
  if (/^(\d\d)\1$/.test(pin)) return true;
  if ("01234567890".includes(pin) || "09876543210".includes(pin)) return true;
  if (pin === "2580" || pin === "0852") return true;
  return phones.some((p) => p.endsWith(pin));
}

/**
 * מנהלות נכנסות רק בסמס או בקישור. החמ"ל רואה את כל הדוכנים, וארבע ספרות
 * לא מספיקות לשמור עליו.
 */
export async function isAdminUser(userId: string, phones: string[]): Promise<boolean> {
  const db = supabaseAdmin();
  const envPhones = (process.env.ADMIN_PHONES ?? "").split(",").map((p) => normalizePhone(p.trim())).filter(Boolean);
  if (phones.some((p) => envPhones.includes(p))) return true;
  if (phones.length) {
    const { data, error } = await db.from("admin_phones").select("phone").in("phone", phones).limit(1);
    if (error || data?.length) return true; // לא הצלחנו לבדוק? לא מסתכנים
  }
  const emails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (emails.length) {
    const { data } = await db.auth.admin.getUserById(userId);
    if (data.user?.email && emails.includes(data.user.email.toLowerCase())) return true;
  }
  return false;
}

export async function phonesOf(userId: string): Promise<string[]> {
  const { data } = await supabaseAdmin().from("phone_accounts").select("phone").eq("user_id", userId);
  return (data ?? []).map((r) => r.phone as string);
}

/** להציע לבחור קוד סודי אחרי כניסה? שגיאה = לא מציעים, הכניסה ממשיכה כרגיל. */
export async function shouldOfferPin(userId: string, phone: string): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin().from("account_pins").select("fails_total").eq("user_id", userId).maybeSingle();
    if (error) return false;
    // יש קוד, אבל טעו בו ואז נכנסו בסמס או בקישור: כנראה נשכח, וזה הזמן לבחור חדש
    if (data && data.fails_total === 0) return false;
    return !(await isAdminUser(userId, [phone]));
  } catch {
    return false;
  }
}
