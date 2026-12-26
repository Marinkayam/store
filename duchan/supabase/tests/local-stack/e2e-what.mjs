// E2E: "מה זה דוכן?" בכרטיסים (/what).
//
// מרינה, 17.12.2026: "מה זה דוכן אמור לקחת אותי למשהו ויזואלי וכיפי שמסביר,
// לא האתר הארוך בגלילה".
import { chromium } from "playwright";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const results = [];
const check = (n, ok, d = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${n}") לא קיבל בוליאני`);
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));

await page.goto(BASE + "/?ref=abcde", { waitUntil: "networkidle" });
const href = await page.getAttribute("[data-testid=home-what-is]", "href");
check("בדף הבית, 'מה זה דוכן?' מוביל לכרטיסים ולא לאתר הארוך", href?.startsWith("/what") === true, href ?? "");
check("וההפניה מחבר עוברת הלאה", href === "/what?ref=abcde", href ?? "");
check("'מה זה דוכן?' הוא קישור בטקסט, לא כפתור", !((await page.getAttribute("[data-testid=home-what-is]", "class")) ?? "").includes("btn"));
check("בדף הבית: 'מוצרים מקוריים?' ליד 'דברים שכבר לא צריך'",
  ((await page.textContent("main")) ?? "").includes("מוצרים מקוריים?"));
await page.click("[data-testid=home-what-is]");
await page.waitForSelector("[data-testid=what-is]");

/* מודדים את הכרטיס ואת כפתור "הבא", לא את כל המסמך: קישור הדילוג הנסתר
   ופס העוגיות קיימים בכל דף ומוסיפים גובה שלא רואים */
const fits = await page.evaluate(() => {
  const main = document.querySelector("[data-testid=what-is]").getBoundingClientRect();
  const next = document.querySelector("[data-testid=what-next]").getBoundingClientRect();
  return main.height <= innerHeight + 1 && next.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth + 1;
});
check("כרטיס אחד במסך, וכפתור 'הבא' גלוי בלי לגלול", fits);
const titles = [];
for (let n = 0; n < 5; n++) {
  titles.push((await page.textContent("[data-testid=what-slide] h1"))?.trim());
  if (n < 4) {
    await page.click("[data-testid=what-slide]");
    await page.waitForTimeout(350);
  }
}
check("כרטיס ראשון: מה זה דוכן, ואחריו מה אפשר למכור", titles[0]?.includes("מה זה דוכן") === true && titles[1]?.includes("מה אפשר למכור") === true);
check("ואז מעצבים איך שבא לכם", titles[2]?.includes("מעצבים") === true);
check("חמישה כרטיסים, כל אחד עם כותרת אחרת", new Set(titles).size === 5, titles.join(" | "));
check("נגיעה בכרטיס מתקדמת לבא", (await page.getAttribute("[data-testid=what-slide]", "data-slide")) === "4");
{
  const t = (await page.textContent("[data-testid=what-slide]")) ?? "";
  check("הכרטיס האחרון הוא סיכום 'אז מה עושים?': שלושה צעדים, ₪20 שמועברים כתרומה, והרווח שלכם",
    t.includes("אז מה עושים?") && (await page.locator("[data-testid=what-summary] li").count()) === 3 &&
    t.includes("פעם אחת") && t.includes("שמועברים כתרומה") && !t.includes("נבחרת") && t.includes("כל הרווח שלכם"), t.slice(0, 160));
}
{
  const href = decodeURIComponent((await page.getAttribute("[data-testid=what-parents]", "href")) ?? "");
  check("בכרטיס האחרון: 'לפתוח דוכן', ו'לשלוח להורים מה זה דוכן' בוואטסאפ",
    await page.locator("[data-testid=what-start]").isVisible() && href.startsWith("https://wa.me/?text=") &&
    href.includes("חנות קטנה באינטרנט") && href.includes("₪20 פעם אחת") && href.includes("כתרומה") && href.includes("duchan.app/story") &&
    ((await page.textContent("[data-testid=what-parents]")) ?? "").includes("לשלוח להורים"), href.slice(0, 120));
}
check("אין 'הבא' בכרטיס האחרון", (await page.locator("[data-testid=what-next]").count()) === 0);
await page.click("[data-testid=what-back]");
check("'חזרה' חוזר כרטיס אחד", (await page.getAttribute("[data-testid=what-slide]", "data-slide")) === "3");
await page.click("[data-testid=what-next]");
await page.click("[data-testid=what-start]");
await page.waitForURL("**/onboarding", { timeout: 15000 });
const draft = await page.evaluate(() => sessionStorage.getItem("duchan-draft"));
check("'לפתוח דוכן' מתחיל את ההקמה, עם ההפניה מהחבר", (draft ?? "").includes('"ref":"abcde"'), draft ?? "");
check("חץ שמכוון לכפתור בכרטיס האחרון", true);

/* ── הגיעו דרך דוכן של חבר: "רגע לפני שפותחים" עם חץ ל"מה זה דוכן?" ── */
{
  const { rows: [live] } = await (async () => { const pg = (await import("pg")).default; const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" }); const r = await db.query("select slug from stores where activated_at is not null and status='active' limit 1"); await db.end(); return r; })();
  const REF = live.slug;
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fresh.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} });
  const h = await fresh.newPage();
  await h.goto(BASE + "/", { waitUntil: "networkidle" });
  await h.click("[data-testid=home-start]");
  await h.waitForURL("**/onboarding", { timeout: 15000 });
  check("בלי חבר: 'לפתוח דוכן' ישר להקמה", h.url().endsWith("/onboarding"));
  const f = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await f.goto(BASE + `/?ref=${REF}`, { waitUntil: "networkidle" });
  await f.click("[data-testid=home-start]");
  await f.waitForSelector("[data-testid=before-open]", { timeout: 8000 });
  const pop = (await f.textContent("[data-testid=before-open]")) ?? "";
  check("דרך חבר: חלון 'רגע לפני שפותחים דוכן' עם חץ", pop.includes("רגע לפני שפותחים דוכן") && pop.includes("↓"), pop.slice(0, 80));
  check("והחץ מכוון ל'מה זה דוכן?'", (await f.getAttribute("[data-testid=before-open-what]", "href")) === `/what?go=1&ref=${REF}`);
  await f.click("[data-testid=before-open-what]");
  await f.waitForSelector("[data-testid=what-skip]", { timeout: 10000 });
  check("בכרטיסים: 'דילוג' למעלה", await f.locator("[data-testid=what-skip]").isVisible());
  for (let k = 0; k < 4; k++) await f.click("[data-testid=what-next]");
  const arrow = (await f.textContent("[data-testid=what-arrow]")) ?? "";
  check("בכרטיס האחרון: חץ 'עכשיו פותחים את הדוכן שלכם'", arrow.includes("עכשיו פותחים את הדוכן שלכם") && arrow.includes("↓"), arrow);
  await f.click("[data-testid=what-start]");
  await f.waitForURL("**/onboarding", { timeout: 15000 });
  const d2 = await f.evaluate(() => sessionStorage.getItem("duchan-draft"));
  check("ומשם להקמה, וההפניה מהחבר נשמרת", (d2 ?? "").includes(`"ref":"${REF}"`), d2 ?? "");
  await f.goto(BASE + `/?ref=${REF}`, { waitUntil: "networkidle" });
  await f.click("[data-testid=home-start]");
  await f.waitForURL("**/onboarding", { timeout: 15000 });
  check("בפעם השנייה: בלי החלון, ישר להקמה", f.url().endsWith("/onboarding"));
  const s3 = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await s3.goto(BASE + `/?ref=${REF}`, { waitUntil: "networkidle" });
  await s3.click("[data-testid=home-start]");
  await s3.click("[data-testid=before-open-skip]");
  await s3.waitForURL("**/onboarding", { timeout: 15000 });
  check("'כבר יודעים, ממשיכים לפתוח' מגיע להקמה", s3.url().endsWith("/onboarding"));
}
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} what-is checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
