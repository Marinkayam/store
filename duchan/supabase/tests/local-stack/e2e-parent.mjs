// E2E: הדף להורה (/parent/[slug]?t=…) — מרינה, 11.2026: "הבעיה שילדים
// נתקעים עליה זה העברה של הכסף בביט".
//
// הילד/ה שולח/ת לינק אחד; ההורה רואה מה נבנה, על מה התשלום, איך משלמים
// בביט, ולוחץ/ת "שילמנו". זה מכניס את הדוכן לתור בחמ"ל — לא מפעיל אותו.
import { chromium } from "playwright";
import pg from "pg";
import { readFileSync } from "fs";
import { createHmac } from "crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyPhone, closeHelper } from "./sms-helper.mjs";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";

const shots = join(tmpdir(), "duchan-e2e-shots", "parent");

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const env = readFileSync(join(HERE, "..", "..", "..", ".env.local"), "utf8");
const envVal = (k) => env.split("\n").find((l) => l.startsWith(`${k}=`))?.split("=").slice(1).join("=").trim();
const SECRET = envVal("PARENT_LINK_SECRET") || envVal("SUPABASE_SERVICE_ROLE_KEY");
const token = (id) => createHmac("sha256", SECRET).update(`parent:${id}`).digest("base64url").slice(0, 16);

const results = [];
const check = (name, ok, detail = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${name}") לא קיבל בוליאני`);
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? " — " + detail : ""}`);
};

const { rows: [seed] } = await db.query("select * from stores order by created_at limit 1");
const orig = {
  activated_at: seed.activated_at, payment_claimed_at: seed.payment_claimed_at, payment_method: seed.payment_method,
  payment_ref: seed.payment_ref, parent_consent_at: seed.parent_consent_at, payment_amount: seed.payment_amount,
};
await db.query(
  "update stores set activated_at=null, payment_claimed_at=null, payment_method=null, payment_ref=null, parent_consent_at=null where id=$1",
  [seed.id]
);
const t = token(seed.id);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const phone = () => browser.newContext({ viewport: { width: 390, height: 844 } }).then((c) => c.newPage());

try {
  /* ── 1: הילד/ה שולח/ת את הלינק האישי ── */
  const kid = await phone();
  await kid.goto(`${BASE}/login`);
  await verifyPhone(kid, "0" + seed.contact_phone.slice(3));
  await kid.waitForTimeout(1200);
  await kid.goto(`${BASE}/activate`);
  await kid.waitForSelector("[data-testid=send-parent]", { timeout: 20000 });
  await kid.waitForFunction(() => decodeURIComponent(document.querySelector("[data-testid=send-parent]")?.getAttribute("href") ?? "").includes("/parent/"), null, { timeout: 10000 }).catch(() => {});
  const msg = decodeURIComponent((await kid.getAttribute("[data-testid=send-parent]", "href")) ?? "");
  check("ההודעה להורה כוללת את הלינק האישי עם הטוקן", msg.includes(`/parent/${seed.slug}?t=${t}`), msg.slice(-80));
  check("ואומרת: פעם אחת, בלי מנוי, והכסף מהמכירות נשאר אצלם", msg.includes("תשלום אחד") && msg.includes("בלי מנוי") && msg.includes("נשאר אצלי"));
  check("ושם הדוכן בהודעה", msg.includes(seed.display_name));
  /* מרינה, 17.12.2026: הלינק לביט ישר בהודעה, ואחריו "שילמנו" בדף ההורה */
  check("ובהודעה הלינק לתשלום בביט (הסכום כבר בפנים), ואחריו ללחוץ 'שילמנו'",
    msg.includes("https://www.bitpay.co.il/app/share-info?i=4ezS9Hhw") && msg.includes("הסכום כבר בפנים") &&
    msg.indexOf("bitpay") < msg.indexOf("/parent/") && msg.includes('"שילמנו"'));

  /* ── 2: לינק בלי טוקן / עם טוקן שגוי ── */
  const bad = await phone();
  await bad.goto(`${BASE}/parent/${seed.slug}?t=xxxxxxxxxxxxxxxx`);
  check("טוקן שגוי: 'הלינק לא שלם', בלי שם הדוכן ובלי כפתור תשלום",
    (await bad.locator("[data-testid=parent-invalid]").count()) === 1 &&
    !((await bad.textContent("body")) ?? "").includes(seed.display_name) &&
    (await bad.locator("[data-testid=parent-paid]").count()) === 0);
  const forged = await fetch(`${BASE}/api/parent/claim`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: seed.slug, t: "xxxxxxxxxxxxxxxx", method: "bit" }),
  });
  const { rows: [afterForged] } = await db.query("select payment_claimed_at from stores where id=$1", [seed.id]);
  check("וקריאה ישירה עם טוקן שגוי נדחית ולא נוגעת בדוכן", forged.status === 403 && afterForged.payment_claimed_at === null, `http=${forged.status}`);

  /* ── 3: הדף עצמו ── */
  const parent = await phone();
  const html = await (await fetch(`${BASE}/parent/${seed.slug}?t=${t}`)).text();
  check("הטלפון של הדוכן לא מופיע בדף", !html.includes(seed.contact_phone) && !html.includes("0" + seed.contact_phone.slice(3)));
  check("noindex", html.includes("noindex"));
  await parent.goto(`${BASE}/parent/${seed.slug}?t=${t}`);
  await parent.waitForSelector("[data-testid=parent-pay]", { timeout: 15000 });
  mkdirSync(shots, { recursive: true });
  await parent.screenshot({ path: `${shots}/parent.png`, fullPage: true });
  const body = (await parent.textContent("body")) ?? "";
  check("כותרת להורים עם שם הדוכן", body.includes("נבנה אצלכם דוכן") && body.includes(seed.display_name));
  const why = (await parent.textContent("[data-testid=parent-why]")) ?? "";
  check("'על מה הכסף': פעם אחת, בלי מנוי, נשאר פתוח, ועל מה זה הולך",
    why.includes("פעם אחת") && why.includes("בלי מנוי") && why.includes("נשאר פתוח") && why.includes("משלחת"));
  /* 22.11.2026: דמי הפתיחה עוברים למשלחת של הנבחרת (lib/pricing TEAM_FUND) */
  const fund = (await parent.textContent("[data-testid=parent-fund]")) ?? "";
  check("כתוב לאן הכסף הולך: כל הסכום, תרומה למשלחת של הנבחרת, לתחרות בפורטוגל",
    fund.includes("כל ה-₪") && fund.includes("תרומה למשלחת") && fund.includes("הפועל עירוני יבנה") && fund.includes("אדרנלין") && fund.includes("פורטוגל"), fund);
  check("לא כתוב שהכסף מכסה אחסון", !body.includes("מכסה את האחסון"));
  const payOl = (await parent.textContent("[data-testid=parent-pay] ol")) ?? "";
  check("הכפתור הראשי: בקשת התשלום בביט, ואומר של מי הבקשה ושהכסף עובר למשלחת",
    (await parent.getAttribute("[data-testid=parent-bit]", "href")) === "https://www.bitpay.co.il/app/share-info?i=4ezS9Hhw&j=true" &&
    ["מרינה רודינסקי", "תמיכה בספורט", "עובר ממנה למשלחת"].every((w) => payOl.includes(w)));
  check("פייבוקס נשאר כדרך שנייה, לקבוצה של המשלחת",
    (await parent.getAttribute("[data-testid=parent-other-way] [data-testid=parent-paybox]", "href")) === "https://links.payboxapp.com/1UMNyxiuX7b" &&
    ((await parent.textContent("[data-testid=parent-other-way] summary")) ?? "").includes("אין ביט"));
  check("יזמות ובטיחות", body.includes("להיות יזמים") && (await parent.locator("[data-testid=learns]").count()) === 1 && (await parent.locator("[data-testid=safety]").count()) === 1);
  check("ומה אומרים לילדים כשמגיעה הזמנה: לא נפגשים לבד, רק אחרי שהכסף הגיע",
    ["לא נפגשים לבד", "רק אחרי שהכסף הגיע"].every((w) => (body ?? "").includes(w)) && (await parent.locator("[data-testid=parent-safety-card] ol > li").count()) === 3);
  check("לפני התשלום הדף אומר שהדוכן סגור, והדוכן מצויר מכוסה",
    body.includes("סגור כרגע") && (await parent.locator("[data-testid=closed-stall]").count()) === 1);
  check("'להיות יזמים' מקופל", (await parent.locator("[data-testid=parent-learns]").evaluate((d) => !d.open)));
  check("שלושה צעדים לתשלום, עם שם הדוכן להעתקה", (await parent.locator("[data-testid=parent-pay] ol > li").count()) === 3 &&
    (await parent.locator("[data-testid=parent-copy-name]").count()) === 1);

  /* ── 4: "שילמנו" ── */
  await parent.fill("[data-testid=parent-ref]", "אבא של תמר");
  await parent.click("[data-testid=parent-paid]");
  await parent.waitForSelector("[data-testid=parent-pending]", { timeout: 15000 });
  /* מרינה, 12.2026: "כתוב קיבלנו אבל למעשה לא קיבלנו" — ההורה רק סימן */
  const pendingText = (await parent.textContent("main")) ?? "";
  check("אחרי 'שילמנו' לא כתוב 'קיבלנו', רק שבודקים שהתשלום הגיע",
    !pendingText.includes("קיבלנו") && (await parent.textContent("[data-testid=parent-pending]"))?.includes("בודקים שהתשלום הגיע") === true);
  check("ההורה רואה דוכן סגור, וכתוב 'הדוכן עדיין סגור'",
    pendingText.includes("הדוכן עדיין סגור") && (await parent.locator("[data-testid=closed-stall]").count()) === 1 && (await parent.locator("[data-testid=pay-track]").count()) === 1);
  check("ובלי ההסברים שלפני התשלום (מה זה דוכן, על מה הכסף, יזמות)",
    !pendingText.includes("מה זה דוכן?") && (await parent.locator("[data-testid=parent-why]").count()) === 0 && !pendingText.includes("להיות יזמים"));
  check("הבטיחות גלויה וברורה: שלושה כללים בכרטיס, והשאר בלחיצה",
    (await parent.locator("[data-testid=parent-safety-card]").isVisible()) &&
    (await parent.locator("[data-testid=parent-safety-card] ol > li").count()) === 3 &&
    ["לא נפגשים לבד", "מוסרים רק אחרי שהכסף הגיע", "לא שולחים פרטים אישיים"].every((w) => pendingText.includes(w)) &&
    (await parent.locator("[data-testid=parent-safety-more]").evaluate((d) => !d.open)));
  const { rows: [claimed] } = await db.query("select * from stores where id=$1", [seed.id]);
  check("'שילמנו' רושם הצהרה + אישור הורים, ולא מפעיל",
    !!claimed.payment_claimed_at && !!claimed.parent_consent_at && claimed.payment_method === "bit" && claimed.payment_ref === "אבא של תמר" && claimed.activated_at === null);
  await parent.waitForTimeout(800);
  const { rows: alerts } = await db.query(
    "select title from admin_alerts where kind='payment_claimed' and ref = $1 and body like '%הורה סימן%'",
    [`${seed.id}:${new Date(claimed.payment_claimed_at).toISOString()}`]
  );
  check("ומגיעה התראה לחמ\"ל: 'הורה סימן ששילם'", alerts.length === 1, alerts.map((a) => a.title).join(" | "));
  /* בלי לרענן: המסך של הילד/ה בודק לבד כל 15 שניות */
  check("והמסך של הילד/ה מתחלף לבד ל'התשלום בבדיקה', בלי רענון",
    (await kid.waitForSelector("[data-testid=payment-pending]", { timeout: 25000 }).then(() => true).catch(() => false)));

  /* ── 5: דוכן שכבר פתוח ── */
  await db.query("update stores set activated_at=now() where id=$1", [seed.id]);
  check("וכשמאשרים, המסך של הילד/ה מתחלף לבד ל'הדוכן שלכם באוויר'",
    (await kid.waitForSelector("[data-testid=store-live]", { timeout: 25000 }).then(() => true).catch(() => false)));
  await parent.goto(`${BASE}/parent/${seed.slug}?t=${t}`);
  check("דוכן פתוח: 'הדוכן פתוח!' ובלי כפתור תשלום",
    (await parent.locator("[data-testid=parent-live]").count()) === 1 && (await parent.locator("[data-testid=parent-paid]").count()) === 0);
} finally {
  await db.query(
    "update stores set activated_at=$2, payment_claimed_at=$3, payment_method=$4, payment_ref=$5, parent_consent_at=$6, payment_amount=$7 where id=$1",
    [seed.id, orig.activated_at, orig.payment_claimed_at, orig.payment_method, orig.payment_ref, orig.parent_consent_at, orig.payment_amount]
  );
  await browser.close();
  await closeHelper();
  await db.end();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} parent-page checks passed`);
process.exit(failed.length ? 1 : 0);
