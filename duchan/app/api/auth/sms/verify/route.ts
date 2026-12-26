import { provePhone, notifyProved } from "@/lib/phone-proof";
import { after, NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { checkParentToken } from "@/lib/parent-link";
import { linkToken } from "@/lib/link-token";
import { normalizePhone } from "@/lib/phone";
import { codeMatches, randomPassword, OTP_MAX_ATTEMPTS } from "@/lib/otp";

/** ניסיונות שגויים למספר בשעה, על פני כל הקודים */
const OTP_MAX_WRONG_PER_HOUR = 10;
import { PILOT_COOKIE } from "@/lib/squish-pilot";
import { logLoginEvent } from "@/lib/login-events";
import { isAdminUser, shouldOfferPin } from "@/lib/pin";

// POST /api/auth/sms/verify { phone, code } — מאמת את הקוד ופותח סשן.
//
// אין כאן סיסמה שהילדה מכירה. לכל משתמשת יש סיסמה אקראית שנוצרת בשרת,
// מוחלפת בכל כניסה, ולעולם לא נשלחת לדפדפן. היא קיימת רק כדי ש-Supabase
// יוכל להנפיק סשן אמיתי, כך שכל שאר המערכת — RLS, מידלוור, הדשבורד —
// ממשיכה לעבוד בדיוק כמו קודם בלי לדעת שהכניסה השתנתה.

/** כתובת פנימית. אף אחת לא רואה אותה ואף אחת לא מקבלת אליה דואר. */
const syntheticEmail = (phone: string) => `${phone}@phone.duchan.app`;

export async function POST(req: NextRequest) {
  let body: { phone?: string; code?: string; attach?: { storeId?: string; token?: string } };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }

  const phone = normalizePhone(body.phone ?? "");
  const code = (body.code ?? "").replace(/\D/g, "");
  if (!phone || code.length !== 6) {
    if (phone) await logLoginEvent(req, { phone, kind: "verify_format", detail: `${code.length} ספרות` });
    return NextResponse.json({ error: "הקוד צריך להיות שש ספרות" }, { status: 400 });
  }

  const db = supabaseAdmin();

  /* מוסיפים מספר לדוכן שנפתח בלי מספר: ראש הדוכן, או ההורה מהלינק שלו.
     בודקים הרשאה לפני שנוגעים בקוד. */
  let attachTo: { id: string; owner_id: string } | null = null;
  if (body.attach) {
    const id = String(body.attach.storeId ?? "");
    const { data: st } = /^[0-9a-f-]{36}$/.test(id)
      ? await db.from("stores").select("id, owner_id, contact_phone").eq("id", id).maybeSingle()
      : { data: null };
    const { data: { user: me } } = await (await supabaseServer()).auth.getUser();
    const allowed = !!st?.owner_id && !st.contact_phone && (me?.id === st.owner_id || checkParentToken(st.id, body.attach.token));
    if (!allowed) return NextResponse.json({ error: "לא הצלחנו לשמור את המספר. אפשר לרענן ולנסות שוב" }, { status: 403 });
    attachTo = { id: st.id as string, owner_id: st.owner_id as string };
  }

  /*
   * כל הקודים החיים של המספר, לא רק האחרון.
   *
   * סמס יכול להתעכב דקה-שתיים. הילדה לא מחכה — לוחצת "שלחי שוב", ואז
   * מגיע הסמס הראשון והיא מקלידה אותו. כשבדקנו רק את הקוד האחרון, קוד
   * אמיתי שהיא קיבלה נדחה כ"לא נכון", והיא ביקשה עוד ועוד — וזה נראה
   * בדיוק כמו "האפליקציה לא שולחת קוד".
   *
   * הספירה של הניסיונות יושבת על הקוד האחרון, כך שקודים ישנים לא נותנים
   * עוד ניסיונות. עד 5 קודים בתוקף של 10 דקות: סיכוי ניחוש של 5 למיליון
   * לניסיון, עם 5 ניסיונות — עדיין זניח.
   */
  const { data: live } = await db
    .from("phone_otps")
    .select("id, code_hash, expires_at, attempts, consumed_at")
    .eq("phone", phone)
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(5);

  const candidates = live ?? [];
  const newest = candidates[0];
  if (!newest) {
    const { data: stale } = await db
      .from("phone_otps")
      .select("id")
      .eq("phone", phone)
      .is("consumed_at", null)
      .limit(1)
      .maybeSingle();
    await logLoginEvent(req, { phone, kind: stale ? "verify_expired" : "verify_none" });
    return NextResponse.json(
      { error: stale ? "תוקף הקוד פג. אפשר לבקש קוד חדש" : "לא נשלח קוד למספר הזה. אפשר לבקש קוד חדש" },
      { status: 400 }
    );
  }
  if (newest.attempts >= OTP_MAX_ATTEMPTS) {
    await logLoginEvent(req, { phone, kind: "verify_locked" });
    return NextResponse.json({ error: "יותר מדי ניסיונות. אפשר לבקש קוד חדש" }, { status: 429 });
  }

  /*
   * תקרת ניסיונות שגויים למספר, על פני כל הקודים: בלי זה, כל קוד חדש
   * מאפס את הספירה ואפשר לנחש בלי סוף (סקירת אבטחה, 11.2026).
   */
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: wrongLastHour } = await db
    .from("login_events")
    .select("id", { count: "exact", head: true })
    .eq("phone", phone)
    .in("kind", ["verify_wrong", "verify_locked"])
    .gte("at", hourAgo);
  if ((wrongLastHour ?? 0) >= OTP_MAX_WRONG_PER_HOUR) {
    await logLoginEvent(req, { phone, kind: "verify_locked", detail: "תקרה שעתית" });
    return NextResponse.json({ error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד שעה" }, { status: 429 });
  }

  /*
   * הניסיון נספר *לפני* הבדיקה, ובצורה אטומית: העדכון עובר רק אם הספירה
   * עדיין מה שקראנו. מאות בקשות מקבילות לא יכולות כולן לראות "0 ניסיונות".
   */
  const { data: counted } = await db
    .from("phone_otps")
    .update({ attempts: newest.attempts + 1 })
    .eq("id", newest.id)
    .eq("attempts", newest.attempts)
    .select("id");
  if (!counted?.length) {
    return NextResponse.json({ error: "רגע, אפשר לנסות שוב" }, { status: 429 });
  }

  const otp = candidates.find((c) => codeMatches(phone, code, c.code_hash));
  if (!otp) {
    const left = OTP_MAX_ATTEMPTS - newest.attempts - 1;
    await logLoginEvent(req, left > 0
      ? { phone, kind: "verify_wrong", detail: `נשארו ${left} ניסיונות` }
      : { phone, kind: "verify_locked", detail: "ניסיון אחרון שגוי" });
    return NextResponse.json(
      { error: left > 0 ? `הקוד לא נכון. נשארו ${left} ניסיונות` : "יותר מדי ניסיונות. אפשר לבקש קוד חדש" },
      { status: 400 }
    );
  }

  // הקוד נשרף מיד. גם אם כל השאר ייכשל, אי אפשר להשתמש בו פעמיים.
  // וגם שאר הקודים החיים של המספר — אחרי כניסה אין סיבה שיישארו פתוחים.
  await db
    .from("phone_otps")
    .update({ consumed_at: new Date().toISOString() })
    .in("id", candidates.map((c) => c.id));

  /**
   * הקוד היה נכון, אבל משהו אצלנו נשבר בדרך לפתיחת הסשן. הקוד כבר נשרף
   * למעלה, כלומר היא הייתה נאלצת לבקש סמס חדש (ועוד אחד על המכסה) בגלל
   * תקלה שלנו. מחזירים אותו, ורושמים ביומן איפה זה נשבר.
   */
  const failSession = async (step: string, msg: string) => {
    await db.from("phone_otps").update({ consumed_at: null }).in("id", candidates.map((c) => c.id));
    await logLoginEvent(req, { phone, kind: "session_failed", detail: step });
    return NextResponse.json({ error: msg }, { status: 500 });
  };

  if (attachTo) {
    const { error } = await db.from("stores").update({ contact_phone: phone }).eq("owner_id", attachTo.owner_id).eq("contact_phone", "");
    if (error) return failSession("שמירת המספר", "לא הצלחנו לשמור את המספר. לנסות שוב");
    /* המספר הופך גם לדרך הכניסה, אלא אם הוא כבר של חשבון אחר (הורה אחד,
       שני ילדים): אז הוא רק המספר להזמנות, והכניסה נשארת עם השם והסיסמה. */
    const { data: has } = await db.from("phone_accounts").select("phone, user_id").or(`phone.eq.${phone},user_id.eq.${attachTo.owner_id}`);
    if (!has?.length) await db.from("phone_accounts").insert({ phone, user_id: attachTo.owner_id });
    /* המספר על חשבון ריק: אימתו פעם מספר ולא פתחו דוכן, או ניסו להיכנס עם מספר
       לפני שהוסיפו אותו. המספר עובר לדוכן, אחרת כניסה איתו מגיעה למקום ריק. */
    const holder = has?.find((h) => h.phone === phone && h.user_id !== attachTo!.owner_id)?.user_id as string | undefined;
    if (holder && !has!.some((h) => h.user_id === attachTo!.owner_id) && !(await isAdminUser(holder, [phone]))) {
      const [{ data: st1 }, { data: mb }] = await Promise.all([
        db.from("stores").select("id").eq("owner_id", holder).limit(1), db.from("store_members").select("store_id").eq("user_id", holder).limit(1),
      ]);
      if (st1 && mb && !st1.length && !mb.length) await db.from("phone_accounts").update({ user_id: attachTo.owner_id, unverified: null }).eq("phone", phone).eq("user_id", holder);
    }
    await logLoginEvent(req, { phone, kind: "verify_ok", detail: "מספר לדוכן" });
    /* המספר של חשבון אחר שיש בו דוכן? שואלים אם גם הוא שלהם (0088). רק את מי
       שמחוברים לדוכן, לא את ההורה מהלינק, ואף פעם לא לחשבון מנהלת. */
    const other = has?.find((h) => h.phone === phone && h.user_id !== attachTo!.owner_id)?.user_id as string | undefined;
    const { data: { user: now } } = await (await supabaseServer()).auth.getUser();
    if (other && now?.id === attachTo.owner_id && !(await isAdminUser(other, [phone]))) {
      const { data: st } = await db.from("stores").select("display_name").eq("owner_id", other).order("created_at", { ascending: true }).limit(1).maybeSingle();
      if (st) return NextResponse.json({ ok: true, attached: true, phone, link: { token: linkToken(attachTo.owner_id, other), stall: st.display_name } });
    }
    return NextResponse.json({ ok: true, attached: true, phone });
  }

  // מי המשתמשת:
  // 1. מספר שכבר אומת בעבר
  // 2. חנות קיימת שנרשמה במייל וזה מספר הוואטסאפ שלה — כך מי שכבר רשומה
  //    נכנסת לחנות שלה בלי שנצטרך להעביר אותה ידנית
  // 3. משתמשת חדשה
  let userId: string | null = null;
  let isNew = false;

  const { data: known } = await db.from("phone_accounts").select("user_id").eq("phone", phone).maybeSingle();
  if (known) {
    userId = known.user_id;
  } else {
    const { data: existingStore } = await db
      .from("stores")
      .select("owner_id")
      .eq("contact_phone", phone)
      .not("owner_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    /* רק לחשבון ותיק שנרשם במייל ועוד לא קשור לשום מספר. אחרת אפשר היה
       לכתוב מספר של מישהי אחרת כטלפון ההזמנות של הדוכן שלך, ובכניסה
       הראשונה שלה היא הייתה נכנסת לחשבון שלך. */
    const { data: ownerHasPhone } = existingStore?.owner_id
      ? await db.from("phone_accounts").select("phone").eq("user_id", existingStore.owner_id).limit(1).maybeSingle()
      : { data: null };
    if (existingStore?.owner_id && !ownerHasPhone) {
      userId = existingStore.owner_id;
    } else {
      const { data: created, error: createErr } = await db.auth.admin.createUser({
        email: syntheticEmail(phone),
        password: randomPassword(),
        email_confirm: true,
        user_metadata: { phone },
      });
      if (createErr || !created.user) {
        return failSession(`פתיחת חשבון: ${createErr?.message ?? "בלי משתמשת"}`, "לא הצלחנו לפתוח חשבון. לנסות שוב");
      }
      userId = created.user.id;
      isNew = true;
    }
    await db.from("phone_accounts").insert({ phone, user_id: userId });
  }
  if (!userId) return failSession("זיהוי החשבון", "לא הצלחנו להיכנס. לנסות שוב");

  const { data: existing } = await db.auth.admin.getUserById(userId);
  const email = existing.user?.email;
  if (!email) return failSession("חשבון בלי כתובת פנימית", "לא הצלחנו להיכנס. לנסות שוב");

  /* טוקן פיילוט, אם הילדה פתחה את הקישור לפני האונבורדינג.
     נצמד כאן ולא ביצירת הפרופיל: בין האימות ליצירת הפרופיל היא כבר
     מאומתת, ו-squish_own_invites מרשה להכניס קישור הזמנה גם בלי
     פרופיל. זה היה החלון. */
  const pilotToken = req.cookies.get(PILOT_COOKIE)?.value;

  const supa = await supabaseServer();
  /* נרשמו עם קוד סודי ועכשיו מאמתים (0086) */
  const { data: { user: current } } = await supa.auth.getUser();
  const proved = await provePhone(userId, phone, current?.id === userId);

  /**
   * פתיחת הסשן, בלי לגעת בסיסמה.
   *
   * קודם זה עבד ע"י החלפת הסיסמה בכל כניסה וכניסה איתה. זה עבד, אבל
   * Supabase מנתק את *כל* הסשנים האחרים של המשתמשת כשהסיסמה משתנה —
   * ובאייפון, אפליקציה במסך הבית, ספארי והדפדפן שבתוך וואטסאפ הם שלושה
   * מקומות נפרדים עם עוגיות נפרדות. כל כניסה באחד מהם ניתקה את השניים
   * האחרים, וכל ניתוק כזה עלה עוד סמס — עד שנגמרה המכסה היומית.
   *
   * magic link שנצרך מיד כאן בשרת פותח סשן חדש ומשאיר את הקיימים חיים.
   */
  let signedIn = false;
  try {
    const { data: link, error: linkErr } = await db.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    const hashed = link?.properties?.hashed_token;
    if (linkErr || !hashed) {
      console.error("[sms] generateLink unavailable:", linkErr?.message ?? "no hashed_token");
    } else {
      const { error } = await supa.auth.verifyOtp({ token_hash: hashed, type: "email" });
      if (error) console.error("[sms] verifyOtp failed:", error.message);
      else signedIn = true;
    }
  } catch (e) {
    console.error("[sms] magic link path threw:", e instanceof Error ? e.message : e);
  }

  // נפילה לאחור למסלול הישן. הוא מנתק סשנים אחרים, אבל כניסה שעובדת
  // עדיפה על כניסה שנשברה בגלל שינוי בצד של Supabase.
  if (!signedIn) {
    const password = randomPassword();
    const { error: updErr } = await db.auth.admin.updateUserById(userId, { password });
    if (updErr) return failSession(`החלפת סיסמה: ${updErr.message}`, "לא הצלחנו להיכנס. לנסות שוב");
    const { error: signInErr } = await supa.auth.signInWithPassword({ email, password });
    if (signInErr) return failSession(`פתיחת סשן: ${signInErr.message}`, "לא הצלחנו להיכנס. לנסות שוב");
  }

  // האם כבר יש לה חנות — הלקוח צריך לדעת אם להמשיך לאונבורדינג או לדשבורד
  const { data: store } = await db
    .from("stores")
    .select("slug")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  /* מרגע הזה השער סגור, גם לפני שקיים פרופיל סקוויש. הצמדה חד-פעמית:
     טוקן שכבר שייך לחשבון אחר לא ייצמד לשני. */
  if (pilotToken) {
    const { data: claimed } = await db.rpc("squish_claim_pilot_token", {
      p_token: pilotToken, p_user: userId,
    });
    if (claimed !== true) {
      console.error(JSON.stringify({ op: "squish.pilot.claim", result: "rejected" }));
    }
  }

  // דוכן משותף (0057): שותף/ה בלי דוכן משלו/ה נכנס/ת לדשבורד, לא לפתיחת
  // דוכן. ומי שמחכה לו/ה הזמנה פתוחה למספר הזה — ישר לעמוד ההצטרפות.
  // שגיאה כאן (הטבלה עוד לא קיימת) = התנהגות ותיקה, לא כניסה שנופלת.
  let hasStore = !!store;
  let invite: string | null = null;
  if (!hasStore) {
    const { data: m } = await db.from("store_members").select("store_id").eq("user_id", userId).limit(1).maybeSingle();
    hasStore = !!m;
  }
  if (!hasStore) {
    const { data: inv } = await db
      .from("store_invites")
      .select("token")
      .eq("phone", phone)
      .is("accepted_at", null)
      .is("cancelled_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    invite = inv?.token ?? null;
  }

  if (proved) after(() => notifyProved(userId!));
  await logLoginEvent(req, { phone, kind: "verify_ok", detail: isNew ? "משתמשת חדשה" : proved ? "המספר אומת" : null });
  // להציע שם וסיסמה, כדי שבפעם הבאה לא יחכו לסמס (0081). רק למי שכבר יש דוכן.
  const offerPin = (hasStore || !!invite) && (await shouldOfferPin(userId, phone));
  const res = NextResponse.json({ ok: true, isNew, hasStore, phone, ...(invite ? { invite } : {}), ...(offerPin ? { offerPin } : {}) });
  // העוגייה סיימה את תפקידה — מכאן ההוכחה יושבת בדאטהבייס
  if (pilotToken) res.cookies.set(PILOT_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
