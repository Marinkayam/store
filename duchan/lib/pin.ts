import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "./supabase/admin";
import { normalizePhone } from "./phone";

/**
 * הסיסמה (0081, 0087). היא עצמה לא נשמרת, גם אנחנו לא רואות אותה: scrypt עם
 * מלח לכל חשבון, ועם מפתח השרת, כך שגיבוי שדלף לא מספיק לניחוש.
 */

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

/**
 * מנהלות נכנסות רק בסמס או בקישור. החמ"ל רואה את כל הדוכנים, וסיסמה
 * של ילדים לא מספיקה לשמור עליו.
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

/** להציע לבחור שם וסיסמה אחרי כניסה עם מספר? שגיאה = לא מציעים, הכניסה ממשיכה כרגיל. */
export async function shouldOfferPin(userId: string, phone: string): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin().from("login_names").select("user_id").eq("user_id", userId).maybeSingle();
    return !error && !data && !(await isAdminUser(userId, [phone]));
  } catch {
    return false;
  }
}
