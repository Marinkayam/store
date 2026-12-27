// E2E: כל הדרך של ילדה אחת, בלי קיצורים במסד: דף הבית → הרשמה → מוצר → ההורה
// מאשר ומשלם מהלינק → החמ"ל פותח → קונה מזמין → ההזמנה מגיעה → כניסה מטלפון אחר.
//
// מרינה, 27.12.2026: "תראה שזה עובד מקצה לקצה ומובן". בכל מסך בודקים גם שיש
// כותרת, ושלא יותר מכפתור ראשי אחד נראה על המסך.
import { chromium } from "playwright";
import pg from "pg";
import { lastCode, verifyPhone, closeHelper } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const SHOTS = process.env.SHOTS, IMG = process.env.IMG ?? "../../../public/demo/jellyfish.webp";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => { if (typeof ok !== "boolean") throw new Error(n); results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`); };
const NAME = "הסקווישים של מיקה", L = "0527430189", E = "972527430189", PASS = "pizza-12";
const clean = async () => {
  const { rows } = await db.query("select owner_id id from stores where display_name=$1 union select user_id from login_names where name=$1", [NAME]);
  await db.query("delete from stores where display_name=$1", [NAME]);
  await db.query("delete from phone_accounts where phone=$1", [E]); await db.query("delete from phone_otps where phone=$1", [E]);
  for (const r of rows) await db.query("delete from auth.users where id=$1", [r.id]);
};
await clean();
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errs = [];
const phone = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await c.addInitScript(() => { try { localStorage.setItem("duchan-cookies-ok", "1"); } catch {} }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
let step = 0;
/** מצלמים, ובודקים שהמסך מובן: כותרת, וכפתור כהה מלא אחד לכל היותר */
const look = async (p, what) => {
  await p.waitForTimeout(900); step++;
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${String(step).padStart(2, "0")}.png` });
  const r = await p.evaluate(() => {
    const vis = (e) => { if (e.closest("details:not([open]) > :not(summary)")) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top < innerHeight && b.bottom > 0; };
    const dark = [...document.querySelectorAll("a,button")].filter(vis).filter((e) => { const b = e.getBoundingClientRect(), c = getComputedStyle(e).backgroundColor.match(/\d+/g)?.map(Number) ?? []; return b.width > 200 && b.height >= 40 && c.length === 3 && c[0] + c[1] + c[2] < 200; });
    return { h: !!document.querySelector("h1,h2"), dark: dark.map((e) => e.textContent.trim().slice(0, 30)), wide: document.documentElement.scrollWidth > innerWidth + 1, dash: /—/.test(document.querySelector("main")?.innerText ?? "") };
  });
  check(`${what}: כותרת, כפתור ראשי אחד, בלי גלישה`, r.h && r.dark.length <= 1 && !r.wide, r.dark.length > 1 ? r.dark.join(" | ") : r.wide ? "גולש" : "");
};

/* ── הילדה ── */
const k = await phone();
await k.goto(BASE, { waitUntil: "networkidle" }); await look(k, "דף הבית");
await k.click("[data-testid=home-start]"); await k.waitForURL("**/onboarding"); await k.waitForSelector("[data-testid=ob-form]"); await look(k, "הרשמה");
const t0 = Date.now();
await k.fill("input[aria-label='שם הדוכן']", NAME); await k.fill("input[aria-label='סיסמה']", PASS); await k.click("[data-testid=ob-save]"); await k.waitForSelector("[data-testid=ob-done]", { timeout: 30000 }); await look(k, "יש לכם דוכן");
await k.click("[data-testid=ob-add-product]"); await look(k, "מוצר ראשון, ריק");
await k.setInputFiles("input[type=file]", IMG); await k.waitForSelector("[data-testid=ob-card] img"); await k.fill("input[aria-label='שם המוצר']", "סקוויש מדוזה"); await k.click("[data-testid=ob-price-15]"); for (let i = 0; i < 4; i++) await k.click("[data-testid=ob-stock] [aria-label='עוד']"); await look(k, "מוצר ראשון, מלא");
await k.click("[data-testid=ob-save-product]"); await k.waitForSelector("[data-testid=ob-shelf]", { timeout: 30000 }); await look(k, "המדף, מוצר אחד");
/* ממלאים את המדף (27.12.2026): עוד שניים, ישר מהמקומות הריקים */
check("המדף: אחד מלא ושניים ריקים, ואפשר להמשיך בלי למלא", (await k.locator("[data-testid=shelf-item]").count()) === 1 && (await k.locator("[data-testid=shelf-empty]").count()) === 2 && await k.locator("[data-testid=ob-enough]").isVisible());
for (const [n, title] of [["צמיד", "המוצר השני"], ["עוגייה", "המוצר השלישי"]]) {
  await k.locator("[data-testid=shelf-empty] input").first().setInputFiles(IMG); await k.waitForSelector("[data-testid=ob-card] img");
  check(`${title}: התמונה כבר בפנים, והשאר ריק`, ((await k.textContent("h1")) ?? "").includes(title) && (await k.inputValue("input[aria-label='שם המוצר']")) === "");
  await k.fill("input[aria-label='שם המוצר']", n); await k.click("[data-testid=ob-price-10]"); await k.click("[data-testid=ob-save-product]"); await k.waitForSelector("[data-testid=ob-shelf]", { timeout: 30000 });
}
await k.waitForSelector("[data-testid=parent-nudge-send]"); await k.waitForTimeout(1200); await look(k, "המדף מלא");
check("המדף מלא: ההודעה להורים מוכנה, עם שלושה מוצרים", decodeURIComponent((await k.getAttribute("[data-testid=parent-nudge-send]", "href")) ?? "").includes("עם 3 מוצרים"));
check("וכתוב כמה זה עולה, לפני ששולחים להורים", /₪\d+ פעם אחת/.test((await k.textContent("[data-testid=ob-shelf]")) ?? ""));
await k.click("[data-testid=ob-to-stall]"); await k.waitForURL("**/dashboard", { timeout: 30000 }); await k.waitForSelector("[data-testid=orders-empty]", { timeout: 20000 });
check("מהשם ועד דוכן עם מוצר: פחות משתי דקות", Date.now() - t0 < 120000, `${Math.round((Date.now() - t0) / 1000)} שניות`);
check("דוכן חדש לא רואה חלון 'חדש בדוכן'", (await k.locator("[data-testid=updates-popup]").count()) === 0);
await look(k, "הדשבורד, אחרי ההרשמה");
await k.goto(`${BASE}/dashboard/products`, { waitUntil: "networkidle" }); await look(k, "המוצרים שלי");
await k.goto(`${BASE}/dashboard/settings`, { waitUntil: "networkidle" }); await look(k, "הדוכן שלי");
await k.goto(`${BASE}/activate`, { waitUntil: "networkidle" }); await look(k, "הדוכן סגור: איך פותחים");
check("המוצר נשמר עם הכמות שבחרו, בלי 'נשאר אחרון'", (await db.query("select p.stock from products p join stores s on s.id=p.store_id where s.display_name=$1 order by p.created_at", [NAME])).rows[0].stock === 5);
const { rows: [st] } = await db.query("select * from stores where display_name=$1", [NAME]);
const link = await k.evaluate(async (id) => (await (await fetch(`/api/stores/parent-link?storeId=${id}`)).json()).path, st.id);

/* ── ההורה, מהלינק ── */
const d = await phone(); await d.goto(BASE + link, { waitUntil: "networkidle" }); await look(d, "ההורה: פותח את הלינק");
await d.click("[data-testid=parent-to-pay]"); await look(d, "ההורה: צעד 1, המספר");
check("ההורה: עוד לא רואים תשלום לפני שיש מספר", (await d.locator("#pay").count()) === 0);
await d.fill("input[aria-label='מספר טלפון']", L); await d.click("button:has-text('לשלוח קוד')"); await d.waitForSelector("input[aria-label='קוד אימות']"); await look(d, "ההורה: מחכה לקוד"); await d.fill("input[aria-label='קוד אימות']", await lastCode(L)); await d.waitForSelector("[data-testid=parent-number]", { state: "detached", timeout: 20000 });
await d.waitForTimeout(900); check("אחרי המספר עוברים לבד לתשלום", await d.locator("#pay").evaluate((e) => e.getBoundingClientRect().top < innerHeight / 2)); step++; if (SHOTS) await d.screenshot({ path: `${SHOTS}/${String(step).padStart(2, "0")}.png` });
await d.locator("[data-testid=parent-paid]").scrollIntoViewIfNeeded(); await d.click("[data-testid=parent-paid]"); await d.waitForSelector("[data-testid=parent-pending]", { timeout: 15000 }); await look(d, "ההורה: שילמנו");
await k.reload({ waitUntil: "networkidle" }); await k.waitForSelector("[data-testid=payment-pending]"); await look(k, "הילדה: מחכים");
/* מרינה, 27.12.2026: "שיבינו שזה שהם סימנו לא אומר שהחנות נפתחה" */
await k.goto(`${BASE}/dashboard`); await k.waitForSelector("[data-testid=pay-track]"); await look(k, "מסך ההזמנות בזמן שמחכים");
check("בזמן שמחכים: 'הדוכן עדיין סגור', ואין כפתור שיתוף", ((await k.textContent("body")) ?? "").includes("הדוכן עדיין סגור") && (await k.locator("[data-testid=orders-empty-whatsapp]").count()) === 0);
await k.goto(`${BASE}/activate`); await k.waitForSelector("[data-testid=payment-pending]");

/* ── מרינה פותחת ── */
const a = await phone(); await a.goto(`${BASE}/login`); await verifyPhone(a, "0509990000"); await a.waitForTimeout(1500); await a.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
const card = a.locator("[data-testid=admin-inbox] > div", { hasText: NAME }); await card.waitFor({ timeout: 20000 }); await card.locator("[data-testid=approve-store]").click(); await a.waitForTimeout(1500);
check("החמ\"ל פותח את הדוכן", !!(await db.query("select activated_at from stores where id=$1", [st.id])).rows[0].activated_at);
await k.goto(`${BASE}/activate`, { waitUntil: "networkidle" }); await k.waitForSelector("[data-testid=store-live]"); await look(k, "הילדה: הדוכן פתוח");

/* ── קונה ── */
const y = await phone(); await y.goto(`${BASE}/s/${st.slug}`, { waitUntil: "networkidle" }); await look(y, "הקונה: הדוכן");
await y.locator("button[aria-label='הוספה מהירה, סקוויש מדוזה']").click(); await y.waitForTimeout(400); await y.click("[data-testid=cart-bar]"); await look(y, "הקונה: הסל");
await y.fill("input[aria-label='השם שלכם']", "דנה"); await y.fill("input[aria-label='מספר טלפון']", "0527778899"); const cash = y.locator("button[aria-label^='תשלום']").first(); if (await cash.count()) await cash.click();
await y.click("button:has-text('שליחת ההזמנה')"); await y.waitForSelector("[data-testid=order-confirmed]", { timeout: 20000 }); await look(y, "הקונה: ההזמנה נשלחה");
const { rows: [o] } = await db.query("select * from orders where store_id=$1", [st.id]); check("ההזמנה נשמרה, ₪15", !!o && Number(o.total) === 15);

/* ── הילדה, מטלפון אחר ── */
const n = await phone(); await n.goto(`${BASE}/login`, { waitUntil: "networkidle" }); await look(n, "כניסה מטלפון אחר");
await n.fill("input[aria-label='שם הדוכן']", NAME); await n.fill("input[aria-label='סיסמה']", PASS); await n.click("[data-testid=name-enter]"); await n.waitForURL("**/dashboard", { timeout: 20000 }); await n.waitForSelector("text=דנה", { timeout: 20000 }); await look(n, "ההזמנה הראשונה");
check("רואים את ההזמנה של דנה, בלי חגיגה שמסתירה אותה", ((await n.textContent("body")) ?? "").includes("סקוויש מדוזה") && (await n.locator("[data-testid=live-celebration], [data-testid=kupa-celebrate]").count()) === 0);
check("בלי שגיאות בדף", errs.length === 0, errs.join(" | "));
await clean(); await b.close(); await db.end(); await closeHelper();
console.log(`\n${results.filter(Boolean).length}/${results.length} עברו`); process.exit(results.every(Boolean) ? 0 : 1);
