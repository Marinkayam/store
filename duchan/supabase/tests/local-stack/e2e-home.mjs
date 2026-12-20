// E2E: מסך הפתיחה — מרינה, 10.2026 (ה"אור" הוסר אחר כך — מסך פשוט):
//   • "הדוכן לא יפה בתוך המסגרת", "קווים יותר דקים", "להדליק את האור"
//   • "אפשר להוריד את המילה דוכן"
//   • "אם כבר פתחתי דוכן אז אתה יודע — אל תכתוב 'כבר פתחתם דוכן?'"
import { chromium } from "playwright";
import { verifyPhone, closeHelper } from "./sms-helper.mjs";
import pg from "pg";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const results = [];
const check = (n, ok, d = "") => {
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};
// הדוכן הפעיל של הזרע — לא סלאג קשיח (בסביבה חדשה הסלאג אחר)
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const { rows: [live] } = await db.query("select slug from stores where contact_phone='972501234567' and activated_at is not null order by created_at limit 1");
await db.end();
const LIVE = live?.slug ?? "qkubk";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
try {
  /* אורחת */
  const guest = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await guest.goto(BASE + "/", { waitUntil: "networkidle" });
  const hero = guest.locator("[data-testid=stall-hero]");
  check("הדוכן על כל רוחב המסך", Math.round((await hero.boundingBox()).width) === 390);
  check("בלי ריבוע שמיים מאחורי הדוכן (בלי מסגרת)", (await hero.locator("svg rect.kp-sky").count()) === 0);
  // מרינה, 10.2026: "איזה עמוס זה... תוריד את כל הלהדליק את האור... בלי המחיר אפילו בשלב הזה"
  check("מסך פשוט: בלי כפתור 'להדליק את האורות'", (await guest.locator("[data-testid=stall-light]").count()) === 0 && !((await guest.textContent("main")) ?? "").includes("להדליק"));
  check("ובלי מחיר או באנר מבצע", (await guest.locator("[data-testid=promo-banner]").count()) === 0 && !(await guest.evaluate(() => { const m = document.querySelector("main").cloneNode(true); m.querySelectorAll("svg").forEach((x) => x.remove()); return m.textContent; })).includes("₪"));
  // השדה "ראיתם דוכן בטיקטוק?" (12.2026) הוא כפתור משני עם מסגרת, לא ראשי
  check("כפתור ראשי אחד: 'לפתוח דוכן'", (await guest.locator("main button:not([data-testid=find-go])").count()) === 1 && (await guest.locator("[data-testid=home-start]").isVisible()));
  { const b = await guest.locator("[data-testid=home-start]").boundingBox(); check("הכפתור נראה בלי לגלול", b.y + b.height <= 844, String(Math.round(b.y + b.height))); }
  const h1 = guest.locator("h1");
  check("המילה 'דוכן' לא מוצגת מתחת לאיור (נשארת לקוראי מסך)", (await h1.textContent()) === "דוכן" && (await h1.evaluate((e) => getComputedStyle(e).position)) === "absolute");
  // עוגיות: למטה ודביק (מרינה), ולא מכסה את "עזרה?"
  const cn = await guest.locator("[data-testid=cookie-note]").boundingBox();
  check("הודעת העוגיות למטה, דביקה", Math.abs(cn.y + cn.height - 844) <= 1, `${Math.round(cn.y)}+${Math.round(cn.height)}`);
  await guest.mouse.wheel(0, 600); await guest.waitForTimeout(300);
  const cn2 = await guest.locator("[data-testid=cookie-note]").boundingBox();
  check("ונשארת במקום כשגוללים", Math.abs(cn2.y - cn.y) <= 1);
  // בדוכן: כשנפתח גיליון מוצר, הבאנר מתחבא ולא מכסה את "הוספה לסל"
  await guest.goto(BASE + `/s/${LIVE}`, { waitUntil: "networkidle" });
  await guest.locator(".grid button[aria-label]").first().click();
  await guest.waitForSelector("button[aria-label='הוספה לסל']", { timeout: 15000 });
  await guest.waitForTimeout(500);
  check("גיליון מוצר פתוח: באנר העוגיות מתחבא", (await guest.getAttribute("[data-testid=cookie-note]", "data-covered")) === "1");
  await guest.click("button[aria-label='הוספה לסל']", { timeout: 5000 });
  check("ו'הוספה לסל' לחיץ", true);
  await guest.goto(BASE + "/", { waitUntil: "networkidle" });
  check("אורחת רואה 'כבר פתחתם דוכן?'", await guest.locator("a[href='/login']:has-text('כבר פתחתם דוכן')").isVisible());

  /* מי שכבר יש לה דוכן */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const me = await ctx.newPage();
  await me.goto(BASE + "/login");
  await verifyPhone(me, "0501234567");
  await me.waitForURL("**/dashboard", { timeout: 20000 });
  // בודקים כל רגע בטעינה, לא רק בסוף — גם הבזק של השאלה הוא באג
  const seen = [];
  await me.exposeFunction("__seen", (v) => seen.push(v));
  await me.addInitScript(() => {
    const tick = () => {
      const a = [...document.querySelectorAll("a[href='/login']")].some((x) => x.textContent.includes("כבר פתחתם דוכן"));
      if (a) window.__seen?.(true);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  /* חנוכה. מרינה, 11.2026: "תעשה אווירה של חנוכה בדוכן". נדלק לבד בימי החג;
     ?hanukkah=N מציג את הלילה ה-N גם מחוץ לחג. */
  {
    const hk = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    const inHoliday = await hk.evaluate(() => {
      const t = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date()) + "T00:00:00Z");
      return ["2026-12-04", "2027-12-24", "2028-12-12", "2029-12-01", "2030-12-20"].some((f) => { const d = Math.round((t - Date.parse(f + "T00:00:00Z")) / 864e5); return d >= 0 && d <= 8; });
    });
    await hk.goto(BASE + "/", { waitUntil: "networkidle" });
    await hk.waitForTimeout(400);
    check(inHoliday ? "חנוכה: היום חג, הקישוט דולק" : "חנוכה: מחוץ לחג אין קישוט", (await hk.locator("[data-testid=hanukkah-stall]").count()) === (inHoliday ? 1 : 0));
    await hk.goto(BASE + "/?hanukkah=3", { waitUntil: "networkidle" });
    await hk.waitForSelector("[data-testid=hanukkah-stall]");
    const layer = hk.locator("[data-testid=hanukkah-stall]");
    check("חנוכה: לילה שלישי, שלושה נרות ושמש", (await layer.getAttribute("data-night")) === "3" && (await layer.locator(".hk-flame").count()) === 4);
    check("חנוכה: הדגלים הצבעוניים, השקית והצנצנת מוסתרים", await hk.evaluate(() => [".hs-flagset", ".hs-bag", ".hs-jar", ".hs-crate-items"].every((q) => getComputedStyle(document.querySelector(q)).display === "none")));
    check("חנוכה: בלי טקסט חדש מתחת לאיור", !((await hk.textContent("main")) ?? "").includes("חנוכה"));
    await hk.goto(BASE + "/?hanukkah=8", { waitUntil: "networkidle" });
    await hk.waitForSelector("[data-testid=hanukkah-stall]");
    check("חנוכה: לילה שמיני, שמונה נרות ושמש", (await hk.locator("[data-testid=hanukkah-stall] .hk-flame").count()) === 9);
    await hk.goto(BASE + "/s/" + LIVE + "?hanukkah=2", { waitUntil: "networkidle" });
    check("חנוכה: שרשרת דגלים בראש הדוכן הציבורי", await hk.locator("[data-testid=hanukkah-garland]").isVisible());
    await hk.context().close();
  }
  await me.goto(BASE + "/", { waitUntil: "networkidle" });
  await me.waitForSelector("[data-testid=my-store-card]", { timeout: 15000 });
  check("עם דוכן: כרטיס 'כבר יש לך דוכן'", await me.locator("[data-testid=my-store-card]").isVisible());
  // בדשבורד: העוגיות יושבות מעל שורת הניווט, לא עליה
  await me.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  await me.waitForTimeout(900);
  const nav = await me.locator("nav[data-bottom-bar]").boundingBox();
  const note = await me.locator("[data-testid=cookie-note]").boundingBox();
  check("בדשבורד: העוגיות מעל שורת הניווט", !!note && !!nav && Math.abs(note.y + note.height - nav.y) <= 2, note && nav ? `${Math.round(note.y + note.height)} / ${Math.round(nav.y)}` : "חסר");
  await me.click("nav[data-bottom-bar] >> text=מוצרים");
  await me.waitForURL("**/dashboard/products");
  check("ושורת הניווט לחיצה (לא מכוסה)", true);
  await me.click("[data-testid=cookie-ok]");
  check("'הבנתי' סוגר", (await me.locator("[data-testid=cookie-note]").count()) === 0);
  check("ו'כבר פתחתם דוכן?' לא מופיע אפילו לרגע", seen.length === 0, `${seen.length} פריימים`);
} finally {
  await browser.close();
  await closeHelper();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
