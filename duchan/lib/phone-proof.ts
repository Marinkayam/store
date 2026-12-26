import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { randomPassword } from "./otp";
import { notifyAdmins } from "./admin-notify";

/**
 * מספר שעוד לא אומת (0086). מי שנרשמו עם קוד סודי רק *כתבו* מספר, ולא
 * הוכיחו שהוא שלהם. לכן כל מה שניתן "לפי המספר" (הזמנה לשותפות, הרשאת
 * מנהלת, פתיחת הדוכן להזמנות) בודק קודם כאן.
 */
export async function phoneVerified(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin().from("phone_accounts").select("unverified").eq("user_id", userId).limit(1).maybeSingle();
  if (error) return true; // לפני 0086: כל המספרים אומתו
  return data?.unverified !== true;
}

/**
 * הוכיחו שהמספר שלהם (סמס או קישור שנשלח אליו). מי שכבר מחוברים באותו חשבון
 * רק מאמתים. מי שנכנסים מבחוץ הם בעלי המספר האמיתיים: הקוד הסודי והכניסות
 * של מי שרשם אותו קודם נמחקים, כדי שאף אחד אחר לא יישאר בפנים.
 */
export async function provePhone(userId: string, phone: string, sameSession: boolean): Promise<boolean> {
  const db = supabaseAdmin();
  const { data } = await db.from("phone_accounts").update({ unverified: null }).eq("phone", phone).eq("user_id", userId).eq("unverified", true).select("phone");
  if (!data?.length) return false;
  if (!sameSession) {
    await db.from("account_pins").delete().eq("user_id", userId);
    await db.auth.admin.updateUserById(userId, { password: randomPassword() }); // מנתק את כל הסשנים
  }
  return true;
}

/** דוכן ששילמו עליו וחיכה רק לאימות המספר: עכשיו אפשר לפתוח אותו */
export async function notifyProved(userId: string): Promise<void> {
  const { data } = await supabaseAdmin().from("stores").select("id, display_name").eq("owner_id", userId).is("activated_at", null).not("payment_claimed_at", "is", null);
  for (const s of data ?? [])
    await notifyAdmins({ kind: "payment_claimed", ref: `${s.id}:proved`, title: `${s.display_name}: המספר אומת`, body: "שילמו, והמספר אומת. אפשר לבדוק את התשלום ולפתוח", url: "/admin" }).catch(() => {});
}
