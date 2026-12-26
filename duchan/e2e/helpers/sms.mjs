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

/**
 * המסך האחרון של ההקמה (12.2026): ההורים יודעים, מספר, ואז "עדיף קוד ב-SMS".
 * הדרך הראשית היא קוד סודי בלי סמס, ו-e2e-signup.mjs בודק אותה.
 */
export async function signupSms(page, local) {
  await page.waitForSelector("[data-testid=ob-save-step]", { timeout: 20000 });
  await page.check("input[aria-label='ההורים שלי יודעים']");
  await page.fill("input[aria-label='מספר טלפון']", local);
  await page.click("[data-testid=ob-sms]");
  await verifyPhone(page, local);
}

export async function closeHelper() {
  await db.end();
}
