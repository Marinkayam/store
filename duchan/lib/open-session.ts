import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { supabaseServer } from "./supabase/server";
import { randomPassword } from "./otp";

/**
 * פתיחת סשן לחשבון קיים, אחרי שהשרת כבר וידא מי נכנסת. אותו מנגנון כמו
 * באימות הסמס: magic link שנצרך כאן, כדי לא לנתק מכשירים אחרים.
 * מחזירה null בהצלחה, או את השלב שנכשל.
 */
export async function openSession(userId: string): Promise<string | null> {
  const db = supabaseAdmin();
  const { data } = await db.auth.admin.getUserById(userId);
  const email = data.user?.email;
  if (!email) return "חשבון בלי כתובת פנימית";
  const supa = await supabaseServer();
  try {
    const { data: gen, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
    const hashed = gen?.properties?.hashed_token;
    if (!error && hashed) {
      const { error: e } = await supa.auth.verifyOtp({ token_hash: hashed, type: "email" });
      if (!e) return null;
      console.error("[session] verifyOtp failed:", e.message);
    }
  } catch (e) {
    console.error("[session] magic link threw:", e instanceof Error ? e.message : e);
  }
  const password = randomPassword();
  const { error: updErr } = await db.auth.admin.updateUserById(userId, { password });
  if (updErr) return "החלפת סיסמה";
  const { error: inErr } = await supa.auth.signInWithPassword({ email, password });
  return inErr ? "פתיחת סשן" : null;
}
