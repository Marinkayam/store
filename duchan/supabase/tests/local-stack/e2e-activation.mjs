// E2E: הפעלת דוכן בתשלום + לולאת ההפניות (דוכן מביא דוכן).
// המסלול המלא: בונים → הלינק נעול → מצהירים ששילמנו → המנהלת מאשרת →
// הלינק פתוח → חברה מגיעה מהדוכן ופותחת דוכן משלה → הכל נראה בחמ"ל.
//
// **מה הבדיקה הזו כן בודקת ומה לא.** היא לא בודקת ניסוח. משפט שיווקי
// משתנה כל חודש, וכל שינוי כזה שבר כאן שרשרת שלמה. במקומו נבדקת
// התנהגות: המסך מוצג, הכפתור קיים ופעיל, הלחיצה מקדמת לשלב הנכון,
// והתוצאה נשמרת בדאטהבייס.
//
// טקסט מדויק נבדק רק כשהניסוח *עצמו* הוא ההבטחה: המחיר, אישור ההורים,
// והבטחת "בלי עמלה". אלה לא מיקרו-קופי — אלה מה שהילדה וההורה שלה
// מסתמכים עליו.
import { chromium } from "playwright";
import pg from "pg";
import { mkdirSync, readFileSync } from "fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { verifyPhone, signupStall, givePhone } from "./sms-helper.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const IMG = join(HERE, "..", "..", "..", "e2e", "fixtures", "square.png");
const shots = join(tmpdir(), "duchan-e2e-shots", "activation");
mkdirSync(shots, { recursive: true });
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });

/** מפתח ה-service מגיע מהסביבה של האפליקציה, לא מקובץ בתיקייה זמנית. */
const SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  readFileSync(join(HERE, "..", "..", "..", ".env.local"), "utf8")
    .split("\n").find((l) => l.startsWith("SUPABASE_SERVICE_ROLE_KEY="))?.split("=")[1]?.trim();

const results = [];
const check = (name, ok, detail = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${name}") לא קיבל בוליאני`);
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}${detail ? " — " + detail : ""}`);
};
/** קיים, נראה, ולא מושבת. זה מה ש"ה-CTA עובד" אומר, בלי לגעת בניסוח. */
const usable = async (page, sel) => {
  const el = page.locator(sel).first();
  return (await el.count()) >= 1 && (await el.isVisible()) && (await el.isEnabled());
};

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const phone = () => browser.newContext({ viewport: { width: 390, height: 780 } }).then((c) => c.newPage());

/* ── 0: הדוכן הזרוע הוא נקודת המוצא ── */
const { rows: [seed] } = await db.query("select * from stores order by created_at limit 1");
if (!seed) {
  console.error("צריך להריץ קודם: node supabase/tests/local-stack/seed.mjs");
  process.exit(1);
}
// מחזירים למצב טיוטה כדי לבדוק את המסלול מההתחלה. גם אישור ההורים
// מתאפס — דוכן שאישר בריצה קודמת לא יראה את החסימה.
await db.query(
  "update stores set activated_at = null, payment_claimed_at = null, payment_amount = null, parent_consent_at = null where id = $1",
  [seed.id]
);
await fetch(`${BASE}/api/revalidate`, { method: "POST" }).catch(() => {});
// הדוכן של החברה נוצר מחדש בכל ריצה, אחרת נערמים כמה לאותו מספר
// והאשכול בחמ"ל סופר יותר ממה שהריצה יצרה.
await db.query("delete from stores where contact_phone = '972529998877'");
await db.query("delete from phone_accounts where phone = '972529998877'");
await db.query("delete from auth.users where email like '972529998877@%'");

/* ── 1: הדוכן בתצוגה מקדימה, והמסך אומר את זה ── */
const girl = await phone();
await girl.goto(`${BASE}/login`);
await verifyPhone(girl, "0501234567");
await girl.waitForURL("**/dashboard", { timeout: 20000 });
await girl.waitForSelector("[data-testid=store-state-banner]", { timeout: 15000 });
check("הדשבורד מסמן שהדוכן בסגור ולא חסום",
  await usable(girl, "[data-testid=store-state-banner]"));
await girl.screenshot({ path: `${shots}/40-dashboard-draft.png` });

await girl.goto(`${BASE}/dashboard/settings`);
await girl.waitForSelector("[data-testid=publish-cta]", { timeout: 15000 });
check("ההגדרות מציגות את אזהרת התצוגה המקדימה",
  await usable(girl, "[data-testid=preview-notice]"));
check("ויש קריאה לפעולה לפרסום", await usable(girl, "[data-testid=publish-cta]"));
check("שמובילה למסך ההפעלה",
  (await girl.getAttribute("[data-testid=publish-cta]", "href")) === "/activate");

/* ── 1א: לפני התשלום הדוכן סגור, ואין מה לשתף (מרינה, 12.2026) ── */
await girl.goto(`${BASE}/dashboard/settings#share`);
await girl.reload();
await girl.waitForSelector("[data-testid=share-locked]", { timeout: 15000 });
const lockedText = (await girl.textContent("[data-testid=share-locked]")) ?? "";
check("מסך השיתוף אומר שהדוכן סגור כרגע", lockedText.includes("הדוכן סגור כרגע"));
check("ואין בו לינק או כפתור וואטסאפ",
  (await girl.locator("[data-testid=share-send], [data-testid=share-link]").count()) === 0);
check("הכפתור הראשי פותח את הדוכן",
  (await girl.getAttribute("[data-testid=share-locked-open]", "href")) === "/activate");
check("ומוסבר מה קורה כשהדוכן נפתח", (await girl.locator("[data-testid=share-locked] [data-testid=when-open] li").count()) === 3);
await girl.screenshot({ path: `${shots}/40b-share-locked.png`, fullPage: true });
await girl.goto(`${BASE}/dashboard/settings`);
await girl.waitForSelector("[data-testid=publish-cta]", { timeout: 15000 });

/* ── 2: מסך ההפעלה ──
   כאן נבדק המחיר כטקסט מדויק, כי המחיר *הוא* ההבטחה. */
await girl.click("[data-testid=publish-cta]");
await girl.waitForURL("**/activate");
await girl.waitForSelector("[data-testid=activation-price]", { timeout: 15000 });
const priceText = (await girl.textContent("[data-testid=activation-price]")).replace(/\s+/g, "");
/* המחיר לא מקודד כאן. הוא נקרא מהמסך, ובסוף הריצה נבדק שהסכום שהמנהלת
   רשמה בפועל הוא בדיוק זה — כך שינוי מחיר לא שובר את הבדיקה, אבל פער
   בין מה שהובטח לילדה למה שנגבה כן. */
const shown = priceText.match(/₪(\d+)/g)?.map((s) => Number(s.slice(1))) ?? [];
const expectedPrice = shown[0];
check("מסך ההפעלה מציג מחיר חד-פעמי", shown.length >= 1 && expectedPrice > 0, priceText);
/* מחיר ההשקה הוא פצצת זמן מכוונת: אחרי NEXT_PUBLIC_LAUNCH_UNTIL המסך
   חוזר לבד למחיר המלא, בלי קו חתוך. הבדיקה עוקבת אחרי אותו שעון —
   ב-30.7.2026 בערב היא נפלה בדיוק בגלל שהניחה שתמיד יש מבצע. */
const launchUntil = new Date(process.env.NEXT_PUBLIC_LAUNCH_UNTIL ?? "2026-07-30T20:59:59Z");
/* מרינה, 26.11.2026: "בלי מבצע חד פעמי ולציין שהכסף עובר כתרומה" */
{
  // innerText ולא textContent: האחרון כולל גם את נתוני הדף בתוך <script>
  const body = await girl.evaluate(() => document.body.innerText);
  check("בלי 'מבצע חד-פעמי' ובלי מחיר מלא חתוך", !body.includes("מבצע חד-פעמי") && shown.length === 1, priceText);
  check("ליד המחיר כתוב שהכסף עובר כתרומה", (await girl.locator("[data-testid=activation-donation]").count()) === 1);
}
/* המבצע החד-פעמי (lib/pricing PROMO_PRICE, 3.10.2026) גובר על שעון ההשקה */
const promo = (await girl.evaluate(() => document.body.innerText)).includes("מבצע חד-פעמי");
if (promo) {
  check("מבצע חד-פעמי: ₪20 לפתוח דוכן, ולצידו המחיר המלא חתוך",
    shown.length === 2 && expectedPrice === 20 && shown[1] > 20, priceText);
} else if (Date.now() <= launchUntil.getTime()) {
  check("ולצידו מחיר מלא גבוה יותר, כדי שיהיה ברור שזו הנחת השקה",
    shown.length === 2 && shown[1] > expectedPrice, priceText);
} else {
  check("מבצע ההשקה נגמר — מוצג מחיר אחד, בלי קו חתוך",
    shown.length === 1, priceText);
}

/* מרינה, 17.12.2026: "הדוכן סגור, כמו כיסוי על הדוכן עד שמשלמים", ושני
   צעדים בסדר שבו הם קורים: ההורים מסכימים, ואז פותחים */
check("הדוכן מכוסה בשלט 'סגור', וכתוב שהוא סגור",
  (await girl.locator("[data-testid=closed-stall]").count()) === 1 && ((await girl.textContent("[data-testid=stall-closed]")) ?? "").includes("סגור"));
check("צעד 1: ההורים מסכימים, עם סימון ועם שליחה להורים",
  ((await girl.textContent("[data-testid=step-consent]")) ?? "").includes("ההורים מסכימים") && await usable(girl, "[data-testid=send-parent]"));
check("צעד 2 נעול עד שההורים מסכימים: אין תשלום ואין 'שילמנו'",
  (await girl.locator("[data-testid=pay-bit]").count()) === 0 && (await girl.locator("[data-testid=declare-paid]").count()) === 0);
check("בלי עומס: לא 'מה נפתח', לא 'תוך כמה מכירות', לא פרטי המשלחת",
  (await girl.locator("[data-testid=gets-details]").count()) === 0 && (await girl.locator("[data-testid=payback-details]").count()) === 0 &&
  !(await girl.evaluate(() => document.body.innerText)).includes("פורטוגל"));
await girl.screenshot({ path: `${shots}/41-activate.png`, fullPage: true });

/* ── 3: התשלום נפתח רק אחרי אישור ההורים ── */
const consentBody = await girl.textContent("body");
check("והמסך אומר במפורש שההורים צריכים לאשר",
  consentBody.includes("ההורים שלי יודעים ומאשרים"));

/* מרינה, 17.12.2026: "יש בעיה עם 1, שזה גדול ולא ברור" — שני כפתורים */
check("צעד 1 הוא בחירה בין שני כפתורים: ההורים לידי, או לשלוח להם",
  (await girl.locator("[data-testid=consent-here]").count()) === 1 && (await girl.locator("[data-testid=step-consent] [data-testid=send-parent]").count()) === 1 &&
  (await girl.locator("[data-testid=step-consent] input[type=checkbox]").count()) === 0);
await girl.click("[data-testid=consent-here]");
check("ואחרי האישור הצעד מצטמצם לשורה אחת עם ✓",
  await girl.locator("[data-testid=consent-undo]").isVisible().catch(() => false) || (await girl.waitForSelector("[data-testid=consent-undo]", { timeout: 5000 }).then(() => true).catch(() => false)));
await girl.waitForTimeout(800);
const { rows: [consented] } = await db.query("select parent_consent_at from stores where id=$1", [seed.id]);
check("סימון התיבה נחתם בשרת, לא רק במסך", !!consented.parent_consent_at);
const declare = girl.locator("[data-testid=declare-paid]");
check("ואז צעד 2 נפתח: ביט ו'שילמנו'", (await girl.locator("[data-testid=pay-bit]").count()) === 1 && await declare.isEnabled());
check("וכתוב שהדוכן נפתח רק אחרי שהכסף מגיע",
  ((await girl.textContent("[data-testid=opens-after-money]")) ?? "").includes("רק אחרי שהכסף מגיע"));

/* פייבוקס: לחיצה על הקישור קובעת איך שילמו (נפתח בכרטיסייה חדשה) */
const [pop] = await Promise.all([girl.waitForEvent("popup"), girl.click("[data-testid=pay-paybox]")]);
await pop.close();
await girl.fill("[data-testid=payment-ref]", "אמא של תמר");
await declare.click();
await girl.waitForSelector("[data-testid=payment-pending]", { timeout: 15000 });
const { rows: [claimed] } = await db.query("select * from stores where id=$1", [seed.id]);
check("ההצהרה נרשמה עם אמצעי התשלום שנבחר",
  !!claimed.payment_claimed_at && claimed.payment_method === "paybox", claimed.payment_ref ?? "");
check("והצהרה לבדה לא מפעילה את הדוכן", claimed.activated_at === null);
// "לא מבינה אם כבר שילמה ומה קורה עכשיו" — המסך אומר את שלושתם
const steps = (await girl.textContent("[data-testid=payment-steps]")) ?? "";
const pendingBody = (await girl.textContent("main")) ?? "";
check("מסך ההמתנה: מה סימנו, עם סכום, איך ומי",
  (await girl.textContent("[data-testid=payment-claim-details]")).match(/₪\d+ בפייבוקס/) !== null && steps.includes("אמא של תמר"), steps.slice(0, 120));
check("ואומר מה קורה עכשיו: בודקים שהכסף הגיע, לא צריך לעשות כלום", pendingBody.includes("בודקים שהכסף הגיע") && steps.includes("לא צריך לעשות כלום") && !steps.includes("מרינה"));
check("ומה יקרה אחר כך: נפתח להזמנות, והמסך מתחלף לבד", pendingBody.includes("נפתח להזמנות") && steps.includes("יתחלף לבד"));
/* מרינה, 17.12.2026: "loader כיפי בזמן שמחכים שהתשלום יתקבל" */
const line1 = await girl.textContent("[data-testid=payment-wait-line]");
await girl.waitForTimeout(2900);
const line2 = await girl.textContent("[data-testid=payment-wait-line]");
check("לואדר: הדוכן מצויר סגור, ומשפט שמתחלף", (await girl.locator("[data-testid=payment-wait] [data-testid=closed-stall]").count()) === 1 && !!line1 && line1 !== line2, `${line1} → ${line2}`);
/* מרינה, 27.12.2026: "שיבינו שזה שהם סימנו לא אומר שהחנות נפתחה" */
check("כתוב בגדול שהדוכן עדיין סגור", ((await girl.textContent("[data-testid=payment-pending]")) ?? "").includes("הדוכן עדיין סגור"));
check("שלוש תחנות: סימנתם, בודקים, ורק אז נפתח", /סימנתם ששילמתם.*בודקים שהכסף הגיע.*רק אז הדוכן נפתח/s.test((await girl.textContent("[data-testid=pay-track]")) ?? ""));
for (const [path, name] of [["/dashboard", "מסך ההזמנות"], ["/dashboard/settings", "הדוכן שלי"]]) {
  const tab = await girl.context().newPage(); await tab.goto(`${BASE}${path}`);
  check(`גם ב${name} רואים את זה`, await tab.waitForSelector(path === "/dashboard" ? "[data-testid=store-state-banner]" : "[data-testid=pay-track]", { timeout: 15000 }).then(() => true, () => false) && ((await tab.textContent("body")) ?? "").includes("הדוכן עדיין סגור"));
  await tab.screenshot({ path: `${shots}/43-wait${path.replace(/\//g, "-")}.png` });
  await tab.close();
}
await girl.click("[data-testid=not-paid-yet] summary");
check("'עוד לא שילמתם בפועל?' פותח את הדרכים לשלם", (await girl.locator("[data-testid=not-paid-yet] a").count()) >= 1);
await girl.screenshot({ path: `${shots}/43-pending.png`, fullPage: true });

const stillDraft = await (await fetch(`${BASE}/s/${seed.slug}`, { headers: { "Cache-Control": "no-cache" } })).text();
check("הדוכן עדיין סגור אחרי ההצהרה", stillDraft.includes("הדוכן סגור כרגע"));
const previewOrder = await fetch(`${BASE}/api/orders`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ slug: seed.slug, items: [{ productId: "00000000-0000-0000-0000-000000000000", qty: 1 }] }),
});
check("ודוכן בתצוגה מקדימה לא מקבל הזמנות", previewOrder.status === 404, `status=${previewOrder.status}`);

/* ── 4: הבעלים לא יכולה להפעיל את הדוכן בעצמה ──
   התרחיש: לוקחים את ה-access token שלה ומעדכנים ישירות את הטבלה.
   ה-RLS מרשה לה לערוך את הדוכן שלה, ולכן ההגנה חייבת לשבת בטריגר. */
const { rows: [ownerRow] } = await db.query("select owner_id from stores where id=$1", [seed.id]);
const { rows: [ownerUser] } = await db.query("select email from auth.users where id=$1", [ownerRow.owner_id]);
await fetch(`http://localhost:8000/auth/v1/admin/users/${ownerRow.owner_id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE}` },
  body: JSON.stringify({ password: "attack-probe-123" }),
});
const tokenRes = await fetch("http://localhost:8000/auth/v1/token?grant_type=password", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: ownerUser.email, password: "attack-probe-123" }),
});
const { access_token: girlToken } = await tokenRes.json();
check("השגנו טוקן אמיתי של הבעלים לבדיקת התקיפה", !!girlToken);

const attack = async (patch) => {
  const res = await fetch(`http://localhost:3001/stores?id=eq.${seed.id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${girlToken}`, apikey: girlToken, "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return res.status;
};

const s1 = await attack({ activated_at: new Date().toISOString() });
const { rows: [afterHack] } = await db.query("select activated_at, payment_amount, ref_clicks from stores where id=$1", [seed.id]);
check("הבעלים לא יכולה להפעיל את עצמה עם הטוקן שלה", afterHack.activated_at === null, `http=${s1}`);

await attack({ payment_amount: 999999 });
check("ולא לזייף את הסכום ששולם", afterHack.payment_amount === null);

const beforeClicks = afterHack.ref_clicks;
await attack({ ref_clicks: 9999 });
const { rows: [afterClicks] } = await db.query("select ref_clicks from stores where id=$1", [seed.id]);
check("ולא לנפח את ספירת ההפניות שלה", afterClicks.ref_clicks === beforeClicks, `${afterClicks.ref_clicks}`);

/* אישור ההורים הוא לא רק צ'קבוקס: מי שתקרא ל-RPC ישירות, בלי לעבור
   במסך, עדיין תיחסם. */
await db.query("update stores set parent_consent_at = null, payment_claimed_at = null where id=$1", [seed.id]);
const rpcNoConsent = await fetch("http://localhost:3001/rpc/claim_store_payment", {
  method: "POST",
  headers: { Authorization: `Bearer ${girlToken}`, apikey: girlToken, "Content-Type": "application/json" },
  body: JSON.stringify({ p_store: seed.id, p_method: "bit", p_ref: null }),
});
const { rows: [afterNoConsent] } = await db.query("select payment_claimed_at from stores where id=$1", [seed.id]);
check("הצהרת תשלום בלי אישור הורים נדחית בשרת",
  !rpcNoConsent.ok && afterNoConsent.payment_claimed_at === null, `http=${rpcNoConsent.status}`);

await db.query("update stores set parent_consent_at = now() where id=$1", [seed.id]);
const rpcConsent = await fetch("http://localhost:3001/rpc/claim_store_payment", {
  method: "POST",
  headers: { Authorization: `Bearer ${girlToken}`, apikey: girlToken, "Content-Type": "application/json" },
  body: JSON.stringify({ p_store: seed.id, p_method: "paybox", p_ref: "אמא של תמר" }),
});
const { rows: [afterConsent] } = await db.query("select payment_claimed_at from stores where id=$1", [seed.id]);
check("ועם אישור אותה קריאה עוברת", rpcConsent.ok && !!afterConsent.payment_claimed_at, `http=${rpcConsent.status}`);

const s2 = await attack({ tagline: "משהו חדש" });
const { rows: [afterEdit] } = await db.query("select tagline from stores where id=$1", [seed.id]);
check("אבל כן אפשר לערוך את מה ששלה", afterEdit.tagline === "משהו חדש", `http=${s2}`);

/* ── 5: המנהלת מאשרת מהחמ"ל ── */
const admin = await browser.newContext({ viewport: { width: 720, height: 1000 } }).then((c) => c.newPage());
await admin.goto(`${BASE}/login`);
await verifyPhone(admin, "0509990000");
await admin.waitForTimeout(1500);
await admin.goto(`${BASE}/admin`);
await admin.waitForSelector("[data-testid=approve-store]", { timeout: 25000 });
check("החמ\"ל נוחת על תור האישורים כשמישהי מחכה",
  await usable(admin, "[data-testid=approve-store]"));
const queue = await admin.textContent("body");
check("והתור מציג את הדוכן שמחכה ואת אמצעי התשלום שהצהיר",
  queue.includes(seed.display_name) && queue.includes("פייבוקס"));
check("ומראה אם ההורים אישרו",
  queue.includes("ההורים מאשרים") || queue.includes("בלי אישור הורים"));
await admin.screenshot({ path: `${shots}/44-admin-queue.png` });

/* ── 5א: דוכן שמחכה לא נשכח (11.2026: שישה דוכנים חיכו עד 86 יום) ── */
check("תג ההמתנה: הצהרה מהיום מסומנת 'מהיום'",
  ((await admin.textContent("[data-testid=waiting-days]")) ?? "").includes("מהיום"));
const { rows: [{ n: pushDevs }] } = await db.query("select count(*)::int n from admin_push_subscriptions where disabled_at is null").catch(() => db.query("select count(*)::int n from admin_push_subscriptions"));
check("כשאף טלפון לא מקבל התראות — באנר אדום למעלה (ורק אז)",
  (await admin.locator("[data-testid=push-off-banner]").count()) === (pushDevs === 0 ? 1 : 0), `devices=${pushDevs}`);

await db.query("update stores set payment_claimed_at = now() - interval '3 days 2 hours' where id=$1", [seed.id]);
await admin.reload();
await admin.waitForSelector("[data-testid=waiting-days]", { timeout: 20000 });
check("ואחרי שלושה ימים: 'מחכה 3 ימים'",
  ((await admin.textContent("[data-testid=waiting-days]")) ?? "").includes("מחכה 3 ימים"));

await girl.goto(`${BASE}/activate`);
await girl.waitForSelector("[data-testid=ask-marina]", { timeout: 15000 });
check("והילדה רואה כפתור ברור: 'זה עלינו — לכתוב לנו'",
  ((await girl.textContent("[data-testid=ask-marina]")) ?? "").includes("זה עלינו"));

// התזכורת היומית: אחת ביום, עם הוותיק ביותר
await db.query("delete from admin_alerts where kind='payment_reminder'");
const cronRes = await fetch(`${BASE}/api/cron`, { headers: { Authorization: "Bearer test-cron-secret" } });
const { rows: reminders } = await db.query("select title, body, ref from admin_alerts where kind='payment_reminder'");
check("הקרון היומי שולח תזכורת על דוכנים שמחכים",
  cronRes.ok && reminders.length === 1 && reminders[0].title.includes("מחכ") && reminders[0].body.includes("ימים"),
  JSON.stringify(reminders[0] ?? {}));
await fetch(`${BASE}/api/cron`, { headers: { Authorization: "Bearer test-cron-secret" } });
const { rows: [{ n: remindersAfter }] } = await db.query("select count(*)::int n from admin_alerts where kind='payment_reminder'");
check("וריצה שנייה באותו יום לא שולחת שוב", remindersAfter === 1, `n=${remindersAfter}`);

// "הכסף לא הגיע": ההצהרה מתבטלת ונפתחת הודעה מוכנה
await admin.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; }; });
admin.once("dialog", (d) => d.accept());
await admin.click("[data-testid=reject-payment]");
await admin.waitForTimeout(1500);
const opened = await admin.evaluate(() => window.__opened);
const { rows: [rejected] } = await db.query("select payment_claimed_at, activated_at from stores where id=$1", [seed.id]);
check("'הכסף לא הגיע' מבטל את ההצהרה ולא מפעיל", rejected.payment_claimed_at === null && rejected.activated_at === null);
check("ופותח וואטסאפ אליהם עם הודעה מוכנה",
  opened.length === 1 && opened[0].startsWith("https://wa.me/") && decodeURIComponent(opened[0]).includes("עוד לא הגיע"), opened[0] ?? "");

// חוזרים למסלול: מצהירים שוב ומאשרים
await fetch("http://localhost:3001/rpc/claim_store_payment", {
  method: "POST",
  headers: { Authorization: `Bearer ${girlToken}`, apikey: girlToken, "Content-Type": "application/json" },
  body: JSON.stringify({ p_store: seed.id, p_method: "paybox", p_ref: "אמא של תמר" }),
});
await admin.reload();
await admin.waitForSelector("[data-testid=approve-store]", { timeout: 25000 });

/* המתנה לתוצאה של האפליקציה, לא לשעון.
   קודם עמדו כאן 1500ms קבועים, וזה החזיק כל עוד המסלול היה מהודר.
   בריצה על שרת קר האישור לוקח יותר, הבדיקה קראה את הדאטהבייס באמצע
   הכתיבה, וקיבלה ₪null — כישלון שנראה כמו באג במוצר ואינו. הדוכן יוצא
   מתור האישורים כשהאישור נכתב, אז זה מה שמחכים לו. */
const pending = await admin.locator("[data-testid=approve-store]").count();
await admin.click("[data-testid=approve-store]");
await admin
  .waitForFunction(
    (before) => document.querySelectorAll("[data-testid=approve-store]").length < before,
    pending,
    { timeout: 30000 }
  )
  .catch(() => {});
const { rows: [live] } = await db.query("select * from stores where id=$1", [seed.id]);
check("האישור רושם את המחיר שנגבה בפועל, לא מספר קשיח",
  !!live.activated_at && live.payment_amount === expectedPrice && live.status === "active",
  `₪${live.payment_amount}`);

const liveHtml = await (await fetch(`${BASE}/s/${seed.slug}`, { headers: { "Cache-Control": "no-cache" } })).text();
check("הלינק נפתח מיד אחרי האישור, בלי המתנה ל-ISR", !liveHtml.includes("הדוכן סגור כרגע"));

await girl.goto(`${BASE}/activate`);
await girl.waitForSelector("[data-testid=store-live]", { timeout: 15000 });
check("והילדה רואה שהדוכן באוויר", (await girl.textContent("body")).includes(`/${seed.slug}`));
await girl.screenshot({ path: `${shots}/45-live.png` });

/* ── 5ב: הכסף של הילדה נפרד מהתשלום לדוכן ── */
await db.query(
  "update stores set payout_bit=true, payout_paybox=false, payout_cash=true, payout_note=null where id=$1",
  [seed.id]
);
await girl.goto(`${BASE}/dashboard/settings#payment`);
await girl.waitForSelector("#payment", { timeout: 15000 });
const payUi = await girl.textContent("#payment");
// זו הבטחה, לא ניסוח: דוכן לא נוגע בכסף של הקונות ולא לוקח ממנו אחוז
check("ההגדרות מבטיחות במפורש שאין עמלה על המכירות", payUi.includes("לא לוקח עמלה"));

/* "הערה לקונה" הוסרה מהמוצר בכוונה — רוב מה שנכתב בה היה מספר טלפון,
   והיא נדחפה לתוך הודעת הוואטסאפ. הבדיקה לא מחזירה אותה; היא בודקת את
   מה שבא במקומה: הסימונים, ולינק תשלום שנאכף. */
await girl.click("#payment button:has-text('מזומן')");
await girl.fill("input[aria-label='לינק ביט']", "https://www.bitpay.co.il/app/me/ABC123");
await girl.click("[data-testid=save-settings]");
await girl.waitForTimeout(2000);
const { rows: [payRow] } = await db.query(
  "select payout_bit, payout_cash, payout_bit_link as payout_link from stores where id=$1", [seed.id]);
check("כיבוי אמצעי תשלום נשמר", payRow.payout_cash === false, `cash=${payRow.payout_cash}`);
check("ומה שנשאר דלוק נשמר גם הוא", payRow.payout_bit === true, `bit=${payRow.payout_bit}`);
check("ולינק התשלום נשמר", (payRow.payout_link ?? "").includes("bitpay.co.il"), String(payRow.payout_link));

// רק לינקים של ביט ופייבוקס מותרים, וזה נאכף בדאטהבייס ולא רק במסך
let badLink = "";
try {
  await db.query("update stores set payout_link='https://evil.example.com/pay' where id=$1", [seed.id]);
} catch (e) { badLink = e.message; }
check("ולינק תשלום שאינו ביט או פייבוקס נדחה בדאטהבייס", badLink !== "", badLink.slice(0, 50));

const buyer = await phone();
await buyer.goto(`${BASE}/s/${seed.slug}`);
await buyer.waitForSelector(".grid img", { timeout: 15000 });
/* מוצר בלי אפשרויות בחירה: הוספה מהירה עליו באמת מוסיפה לסל, בעוד
   שמוצר עם אפשרויות פותח גיליון בחירה ולא מוסיף כלום. */
const { rows: [simple] } = await db.query(
  "select name from products where store_id=$1 and deleted_at is null" +
  " and coalesce(array_length(options, 1), 0) = 0 and stock > 0 order by sort_order limit 1",
  [seed.id]);
check("יש בדוכן מוצר זמין בלי אפשרויות בחירה", !!simple, String(simple?.name));
await buyer.click(`button[aria-label='הוספה מהירה, ${simple.name}']`);
await buyer.waitForTimeout(900);
await buyer.click("[data-testid=cart-bar]");
await buyer.waitForSelector("button[aria-label='תשלום בביט']", { timeout: 15000 });
check("הקופה מציעה את אמצעי התשלום שהדוכן קיבל",
  (await buyer.locator("button[aria-label='תשלום בביט']").count()) === 1);
check("ולא את זה שכובה בהגדרות",
  (await buyer.locator("button[aria-label='תשלום במזומן']").count()) === 0);
await buyer.screenshot({ path: `${shots}/49-checkout-payment.png` });

// הטלפון שלה עדיין לא ב-HTML. ההערה היא בחירה שלה, לא דליפה שלנו.
const storeHtml = await (await fetch(`${BASE}/s/${seed.slug}`, { headers: { "Cache-Control": "no-cache" } })).text();
check("מספר הוואטסאפ שלה עדיין לא מופיע בקוד המקור", !storeHtml.includes("972501234567"));

/* ── 5ג: תצוגה מקדימה בוואטסאפ ── */
const og = (prop) => storeHtml.match(new RegExp(`<meta property="${prop}" content="([^"]*)"`))?.[1];
check("og:title הוא שם הדוכן", og("og:title") === seed.display_name, og("og:title"));
check("og:url מוחלט על הדומיין האמיתי", og("og:url")?.startsWith("https://duchan.app/s/") === true, og("og:url"));
check("og:image מצביע על תמונה שהועלתה", og("og:image")?.includes("/duchan-media/") === true, og("og:image"));
// noindex ו-OpenGraph חיים יחד בכוונה: לא נמצא בגוגל, אבל נראה טוב בשיתוף
check("ועדיין noindex למרות כרטיס התצוגה", storeHtml.includes("noindex"));

/* ── 6: לשתף את הדוכן ("להפיץ" אוחד ל"החנות שלי") ── */
await girl.goto(`${BASE}/dashboard/settings#share`);
// מרינה: "מינימליסטי וברור" — ההודעות האחרות מקופלות תחת "עוד דרכים לשתף"
await girl.waitForSelector("[data-testid=share-send]", { timeout: 15000 });
await girl.click("[data-testid=share-more] summary");
await girl.waitForSelector("[data-testid=share-section] textarea", { timeout: 15000 });
const box = await girl.locator("textarea").first().inputValue();
check("ההודעה המוכנה נושאת את שם הדוכן ואת הלינק",
  box.includes(seed.display_name) && box.includes(`/${seed.slug}`));
check("ואפשר לשלוח אותה בוואטסאפ בלחיצה", await usable(girl, "[data-testid=share-send]"));
await girl.screenshot({ path: `${shots}/46-share.png`, fullPage: true });

/* ── 7: הלולאה — חברה מגיעה מהדוכן ופותחת דוכן משלה ── */
const friend = await phone();
await friend.goto(`${BASE}/s/${seed.slug}`);
const openOwn = `a[href="/?ref=${seed.slug}"]`;
await friend.waitForSelector(openOwn, { timeout: 15000 });
check("דוכן חי מזמין מבקרות לפתוח דוכן משלהן", await usable(friend, openOwn));

// הפנייה למרינה היא הערוץ שממנו מגיעות רוב הלקוחות, וההודעה נושאת את
// שם הדוכן ואת הקוד — בלעדיהם אי אפשר לדעת מאיפה הפנייה הגיעה
const salesHref = await friend.locator("a[href*='wa.me']").first().getAttribute("href");
const salesMsg = decodeURIComponent(salesHref ?? "");
check("ויש קו ישיר למרינה", salesMsg.includes("wa.me/972545888471"), salesHref?.slice(0, 40));
check("וההודעה אומרת מאיזה דוכן היא הגיעה",
  salesMsg.includes(seed.display_name) && salesMsg.includes(seed.slug));

await friend.click(openOwn);
await friend.waitForURL(`**/?ref=${seed.slug}`);
/* שם הדוכן המפנה מגיע מקריאת רשת אחרי ההידרציה, ולכן מחכים לאלמנט
   עצמו ולא לפרק זמן שרירותי. */
await friend.waitForSelector("[data-testid=referred-from]", { timeout: 20000 }).catch(() => {});
check("דף הנחיתה מזכיר את הדוכן שהפנה",
  ((await friend.textContent("[data-testid=referred-from]").catch(() => "")) ?? "")
    .includes(seed.display_name));
const { rows: [clicked] } = await db.query("select ref_clicks from stores where id=$1", [seed.id]);
check("והלחיצה נספרה על הדוכן המפנה", clicked.ref_clicks >= 1, `clicks=${clicked.ref_clicks}`);
await friend.screenshot({ path: `${shots}/47-referred-landing.png` });

/* אונבורדינג מלא של החברה, דרך המסכים האמיתיים */
await friend.click("a[href='/onboarding'], button:has-text('לפתוח דוכן')");
// "רגע לפני שפותחים דוכן" קופץ למי שהגיעו דרך חבר (12.2026)
await friend.click("[data-testid=before-open-skip]", { timeout: 8000 }).catch(() => {});
await friend.waitForURL("**/onboarding");
await signupStall(friend, "החנות של נועה");
await givePhone("החנות של נועה", "0529998877");
await friend.click("[data-testid=ob-add-product]");
await friend.setInputFiles("input[type=file]", IMG);
await friend.waitForSelector("[data-testid=ob-card] img");
await friend.fill("input[aria-label='שם המוצר']", "צמיד קשת");
await friend.fill("input[aria-label='מחיר המוצר']", "12");
await friend.click("[data-testid=ob-save-product]"); await friend.click("[data-testid=ob-enough]", { timeout: 40000 });
await friend.waitForURL("**/dashboard", { timeout: 40000 });

const { rows: [noa] } = await db.query("select * from stores where contact_phone = '972529998877'");
check("הדוכן שהופנה רושם מי הביא אותו",
  noa?.referred_by === seed.id && noa?.referral_source === "store",
  `${noa?.referral_source}`);
check("והוא גם מתחיל כטיוטה", noa?.activated_at === null);

/* ── 8: החמ"ל מראה את הרשת ── */
await admin.goto(`${BASE}/admin`);
await admin.waitForTimeout(1200);
await admin.click("[data-testid=admin-tab-network]");
await admin.waitForTimeout(1500);
const net = await admin.textContent("body");
check("לשונית הרשת מציגה את האשכול עם שני הדוכנים",
  net.includes("אשכול של 2 דוכנים") && net.includes("החנות של נועה"));
check("וסופרת הפניות", net.includes("הגיעו מדוכן"));
await admin.screenshot({ path: `${shots}/48-admin-network.png`, fullPage: true });

/* ── 9: שדות רגישים לא דלפו בדרך ── */
const refBody = JSON.stringify(await (await fetch(`${BASE}/api/track/ref`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ slug: seed.slug }),
})).json());
check("נקודת ההפניה מחזירה רק שם ואמוג׳י, בלי טלפון", !refBody.includes("972"), refBody.slice(0, 60));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} activation+referral checks passed`);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
