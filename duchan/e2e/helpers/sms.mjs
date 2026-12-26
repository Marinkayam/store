// עוזר משותף לבדיקות: הרשמה וכניסה בסמס, קריאת הקוד מתיבת היוצא של השים.
import pg from "pg";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });

export async function lastCode(local) {
  const { rows } = await db.query(
    "select msg from sms_outbox where recipient = $1 order by created_at desc limit 1",
    [local]
  );
  return rows[0]?.msg?.match(/\d{6}/)?.[0] ?? null;
}

/** ממלא מספר, מבקש קוד, קורא אותו מה-DB ומקליד. מחזיר כשהאימות הסתיים. */
export async function verifyPhone(page, local) {
  // הגבלת "קוד אחד לדקה" היא נכונה במוצר ומפריעה בבדיקות רצופות
  await db.query("delete from phone_otps where phone = $1", ["972" + local.replace(/^0/, "")]);
  // מילוי לפני ההידרציה של React נמחק כשהיא מסיימת, והכפתור נשאר מושבת.
  // ממלאים, מוודאים שהערך נשאר, ואם לא — ממלאים שוב.
  await phoneLogin(page);
  const field = page.locator("input[aria-label='מספר טלפון']");
  await field.waitFor({ state: "visible", timeout: 20000 });
  for (let i = 0; i < 5; i++) {
    await field.fill(local);
    await page.waitForTimeout(250);
    if ((await field.inputValue()) === local) break;
  }
  await page.click("button:has-text('לשלוח לי קוד')");
  await page.waitForSelector("input[aria-label='קוד אימות']", { timeout: 20000 });
  const code = await lastCode(local);
  if (!code) throw new Error(`לא נשלח קוד ל-${local}`);
  // הצעת הקוד הסודי אחרי כניסה (app/pin) — e2e-pin.mjs בודק אותה בעצמו
  await page.evaluate(() => { try { if (!localStorage.getItem("e2e-pin-offer")) localStorage.setItem("duchan-pin-later", String(Date.now() + 1e10)); } catch {} }).catch(() => {});
  await page.fill("input[aria-label='קוד אימות']", code);
  // פופאפ "מה חדש" מוצג לחנויות ותיקות וחוסם קליקים בבדיקות — מסמנים
  // "כבר ראיתי" כברירת מחדל. הבדיקה של הפופאפ עצמו מוחקת את הסימון.
  await page.evaluate(() => {
    try { localStorage.setItem("duchan-whatsnew-2026-09-looks", "1"); } catch {}
    // אותו דבר לחגיגות של קופת הדוכן (app/dashboard/kupa/celebrate.tsx).
    // e2e-kupa.mjs מוחק את הסימון ובודק אותן.
    try { localStorage.setItem("kupa-quiet", "1"); } catch {}
    // וגיליון "התשלום התקבל, הדוכן באוויר!" (app/dashboard/live-celebration.tsx),
    // שקופץ פעם אחת בדוכן שהופעל בשבועיים האחרונים ומכסה את המסך.
    try { localStorage.setItem("duchan-live-quiet", "1"); } catch {}
    // וחלון "חדש בדוכן" (app/dashboard/updates-popup.tsx). e2e-updates.mjs בודק אותו
    try { localStorage.setItem("duchan-updates-quiet", "1"); } catch {}
    // "עוד אפשרויות" בעורך המוצר פתוח — הבדיקות של צבעים, דרופים וקטגוריות
    // לוחצות שם. e2e-firststeps בודק את העורך הפשוט ומוחק את הסימון.
    try { localStorage.setItem("duchan-editor-more", "1"); } catch {}
    try { localStorage.setItem("duchan-design-open", "1234"); } catch {}
  }).catch(() => {});
}

/** נרשמים: שם וסיסמה במסך אחד (12.2026). מסתיים ב"יש לכם דוכן!". */
export async function signupStall(page, name, password = "sunny-73") {
  await page.waitForSelector("[data-testid=ob-form]", { timeout: 20000 });
  // ריצה קודמת מחקה את הדוכן, אבל השם שלה נשאר תפוס
  await db.query("delete from auth.users u using login_names l where l.user_id = u.id and l.name = $1 and not exists (select 1 from stores s where s.owner_id = u.id)", [name]);
  await page.waitForTimeout(400); // הידרציה
  await page.fill("input[aria-label='שם הדוכן']", name);
  await page.fill("input[aria-label='סיסמה']", password);
  await page.click("[data-testid=ob-save]");
  await page.waitForSelector("[data-testid=ob-done]", { timeout: 40000 });
}

/** מסך הכניסה נפתח עם שם וסיסמה. עוברים לכניסה עם מספר, כמו דוכנים ותיקים. */
export async function phoneLogin(page) {
  await page.waitForSelector("[data-testid=to-phone-login], input[aria-label='מספר טלפון'], input[aria-label='קוד אימות']", { timeout: 20000 });
  if (await page.locator("[data-testid=to-phone-login]").count()) await page.click("[data-testid=to-phone-login]");
}

/** כאילו כבר הוסיפו ואימתו מספר (הדרך האמיתית נבדקת ב-e2e-signup.mjs) */
export async function givePhone(name, local) {
  const phone = "972" + local.replace(/^0/, "");
  const { rows: [st] } = await db.query("update stores set contact_phone=$2 where id=(select id from stores where display_name=$1 order by created_at desc limit 1) returning owner_id", [name, phone]);
  await db.query("insert into phone_accounts (phone, user_id) values ($1,$2) on conflict do nothing", [phone, st.owner_id]);
}

export async function closeHelper() {
  await db.end();
}
