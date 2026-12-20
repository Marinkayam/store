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
for (let n = 0; n < 7; n++) {
  titles.push((await page.textContent("[data-testid=what-slide] h1"))?.trim());
  if (n < 6) {
    await page.click("[data-testid=what-slide]");
    await page.waitForTimeout(350);
  }
}
check("כרטיס ראשון: מה זה דוכן, ואחריו מה אפשר למכור", titles[0]?.includes("מה זה דוכן") === true && titles[1]?.includes("מה אפשר למכור") === true);
check("ואז מעצבים איך שבא לכם", titles[2]?.includes("מעצבים") === true);
check("שבעה כרטיסים, כל אחד עם כותרת אחרת", new Set(titles).size === 7, titles.join(" | "));
check("נגיעה בכרטיס מתקדמת לבא", (await page.getAttribute("[data-testid=what-slide]", "data-slide")) === "6");
{
  const t = (await page.textContent("[data-testid=what-slide]")) ?? "";
  check("הכרטיס האחרון הוא סיכום 'אז מה עושים?': שלושה צעדים, ₪20 כתמיכה בנבחרת, והרווח שלכם",
    t.includes("אז מה עושים?") && (await page.locator("[data-testid=what-summary] li").count()) === 3 &&
    t.includes("פעם אחת") && t.includes("תמיכה בנבחרת האקרובטיקה") && t.includes("כל הרווח שלכם"), t.slice(0, 160));
}
check("בכרטיס האחרון: 'לפתוח דוכן', וקישור להורים לסיפור המלא",
  await page.locator("[data-testid=what-start]").isVisible() && (await page.getAttribute("[data-testid=what-parents]", "href")) === "/story");
check("אין 'הבא' בכרטיס האחרון", (await page.locator("[data-testid=what-next]").count()) === 0);
await page.click("[data-testid=what-back]");
check("'חזרה' חוזר כרטיס אחד", (await page.getAttribute("[data-testid=what-slide]", "data-slide")) === "5");
await page.click("[data-testid=what-next]");
await page.click("[data-testid=what-start]");
await page.waitForURL("**/onboarding", { timeout: 15000 });
const draft = await page.evaluate(() => sessionStorage.getItem("duchan-draft"));
check("'לפתוח דוכן' מתחיל את ההקמה, עם ההפניה מהחבר", (draft ?? "").includes('"ref":"abcde"'), draft ?? "");
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} what-is checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
