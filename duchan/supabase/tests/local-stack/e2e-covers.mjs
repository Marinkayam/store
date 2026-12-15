// E2E: קאבר, תמונת דוכן ותמונת רקע, מקצה לקצה.
//
// מהשטח, 12.2026: "יש בעיה נראה לי בהעלאת קאברים ותמונות רקע".
//
// מה נמצא ומה נבדק כאן:
//   1. קאבר ותמונת דוכן נשמרו בכתובת קבועה (cover.webp), וה-CDN מחזיק
//      עותק 4 שעות: מי שהחליפה קאבר ראתה בדוכן את הישן. עכשיו כל העלאה
//      מקבלת כתובת חדשה, והדוכן מציג מיד את החדשה.
//   2. בזמן ההעלאה לא קרה כלום על המסך. עכשיו התמונה מופיעה מיד עם
//      "מעלים...", והכפתורים נעולים עד שזה נגמר (אין העלאה כפולה).
//   3. בחירה חוזרת של אותה תמונה (אחרי כישלון) לא עשתה כלום.
//   4. העלאה שנכשלה משאירה את מה שהיה, עם הודעה ברורה.
//   5. קאבר מצילום לרוחב לא נחתך לריבוע.
import { chromium } from "playwright";
import pg from "pg";
import { verifyPhone } from "./sms-helper.mjs";

const BASE = process.env.E2E_BASE ?? "http://localhost:3777";
const db = new pg.Pool({ host: "/tmp", port: 5433, user: "postgres", database: "duchan" });
const results = [];
const check = (n, ok, d = "") => {
  if (typeof ok !== "boolean") throw new Error(`check("${n}") לא קיבל בוליאני`);
  results.push({ n, ok });
  console.log(`${ok ? "PASS" : "FAIL"}: ${n}${d ? " — " + d : ""}`);
};

const { rows: [store] } = await db.query(
  "select * from stores where activated_at is not null order by created_at limit 1"
);
if (!store) {
  console.error("צריך דוכן פעיל. הריצי seed.mjs ואז e2e-activation.mjs");
  process.exit(1);
}
const saved = { cover_key: store.cover_key, avatar_key: store.avatar_key, bg_key: store.bg_key, bg_pattern: store.bg_pattern };
await db.query("update stores set cover_key=null, avatar_key=null, bg_key=null, bg_pattern=null where id=$1", [store.id]);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
const girl = await ctx.newPage();
let tick = 0;
const fresh = () => `${BASE}/s/${store.slug}?t=${Date.now()}-${tick++}`;
const row = async () => (await db.query("select cover_key, avatar_key, bg_key, bg_pattern from stores where id=$1", [store.id])).rows[0];

/** תמונה בגודל ובצבע נתונים, כמו צילום מהטלפון */
const photo = async (w, h, color) => Buffer.from((await girl.evaluate(([w, h, color]) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = color; x.fillRect(0, 0, w, h);
  return c.toDataURL("image/png").split(",")[1];
}, [w, h, color])), "base64");

const until = async (fn, ms = 15000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await girl.waitForTimeout(250); }
  return false;
};

await girl.goto(`${BASE}/login`);
await verifyPhone(girl, "0501234567");
await girl.waitForURL("**/dashboard", { timeout: 20000 });
await girl.goto(`${BASE}/dashboard/settings#design`);
await girl.waitForSelector("[data-testid=cover-picker]", { timeout: 20000 });

/* הקלט של הקאבר הוא הראשון מבין השניים שלפני הדוכן הניתן לעריכה */
const inputs = girl.locator("#identity >> xpath=preceding-sibling::input");
check("יש קלטי קובץ לקאבר ולתמונת הדוכן", (await inputs.count()) === 2);
const coverFile = inputs.nth(0);
const avatarFile = inputs.nth(1);

/* ── 1. קאבר מצילום לרוחב, עם "מעלים..." בזמן ההעלאה ── */
// מאטים את ה-PUT כדי לראות את מצב הביניים
let slow = true;
await girl.route("**/*", async (route) => {
  const r = route.request();
  if (r.method() === "PUT" && slow) await new Promise((res) => setTimeout(res, 1500));
  await route.continue();
});
await coverFile.setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: await photo(1200, 600, "#e85d75") });
check("בזמן ההעלאה רואים 'מעלים...' על הקאבר", await until(async () => (await girl.locator("[data-testid=cover-hero] [data-testid=uploading-veil]").count()) === 1, 4000));
check("והכפתורים נעולים (אין העלאה כפולה)", await girl.locator("[data-testid=cover-upload]").isDisabled());
check("ההעלאה מסתיימת והשכבה יורדת", await until(async () => (await girl.locator("[data-testid=uploading-veil]").count()) === 0));
const c1 = (await row()).cover_key;
check("הקאבר נשמר בכתובת ייחודית", /\/cover\/[0-9a-f-]{36}\.(webp|jpg)$/.test(c1 ?? ""), c1);
check("הכפתור משתחרר", !(await girl.locator("[data-testid=cover-upload]").isDisabled()));

const b = await ctx.newPage();
await b.goto(fresh(), { waitUntil: "networkidle" });
const coverSrc = async () => b.evaluate(() => {
  const el = [...document.querySelectorAll("img, [style]")].find((e) =>
    (e.getAttribute("src") ?? "").includes("/cover/") || (e.getAttribute("style") ?? "").includes("/cover/"));
  return el ? (el.getAttribute("src") ?? el.getAttribute("style")) : null;
});
const s1 = await coverSrc();
check("הדוכן מציג את הקאבר", !!s1 && s1.includes(c1), s1?.slice(0, 120));
const dims = await b.evaluate(async (k) => {
  const img = new Image();
  img.src = [...document.querySelectorAll("img")].map((i) => i.src).find((s) => s.includes(k)) ?? "";
  await img.decode().catch(() => {});
  return { w: img.naturalWidth, h: img.naturalHeight };
}, c1);
check("צילום לרוחב לא נחתך לריבוע", dims.w === 2 * dims.h && dims.w > 0, `${dims.w}×${dims.h}`);

/* ── 2. החלפת קאבר: כתובת חדשה, והדוכן מציג מיד את החדש ── */
slow = false;
await coverFile.setInputFiles({ name: "wide2.png", mimeType: "image/png", buffer: await photo(1200, 600, "#3b82f6") });
check("החלפה נשמרת", await until(async () => ((await row()).cover_key ?? c1) !== c1));
const c2 = (await row()).cover_key;
check("בכתובת אחרת מהקודמת (לא מהמטמון)", c2 !== c1 && /\/cover\//.test(c2 ?? ""), c2);
await b.goto(fresh(), { waitUntil: "networkidle" });
const s2 = await coverSrc();
check("והדוכן מציג את החדש, לא את הישן", !!s2 && s2.includes(c2) && !s2.includes(c1));

/* ── 3. אותה תמונה פעמיים ברצף: גם הבחירה השנייה עולה ── */
const same = await photo(1000, 500, "#22c55e");
await coverFile.setInputFiles({ name: "same.png", mimeType: "image/png", buffer: same });
await until(async () => ((await row()).cover_key ?? c2) !== c2);
const c3 = (await row()).cover_key;
await girl.waitForTimeout(500);
await coverFile.setInputFiles({ name: "same.png", mimeType: "image/png", buffer: same });
check("בחירה חוזרת של אותה תמונה עולה שוב", await until(async () => ((await row()).cover_key ?? c3) !== c3));

/* ── 4. העלאה שנכשלה: נשאר מה שהיה, עם הודעה ── */
const c4 = (await row()).cover_key;
const heroBefore = await girl.locator("[data-testid=cover-hero] img").getAttribute("src");
await girl.unroute("**/*");
await girl.route("**/*", (route) => (route.request().method() === "PUT" ? route.abort("failed") : route.continue()));
await coverFile.setInputFiles({ name: "fail.png", mimeType: "image/png", buffer: await photo(1200, 600, "#000000") });
check("כישלון מציג הודעה", await until(async () => (await girl.locator("text=ההעלאה נחסמה").count()) > 0, 8000));
check("והקאבר השמור לא השתנה", (await row()).cover_key === c4);
const heroImg = await girl.locator("[data-testid=cover-hero] img").getAttribute("src");
check("ובהגדרות חוזרת התמונה הקודמת, לא זו שנכשלה", !!heroImg && heroImg === heroBefore, heroImg?.slice(0, 60));
check("והכפתור לא נשאר נעול", !(await girl.locator("[data-testid=cover-upload]").isDisabled()));
await girl.unroute("**/*");

/* ── 5. תמונת הדוכן: כתובת ייחודית, החלפה מתעדכנת ── */
await avatarFile.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await photo(500, 500, "#f59e0b") });
check("תמונת הדוכן נשמרת", await until(async () => !!(await row()).avatar_key));
const a1 = (await row()).avatar_key;
check("בכתובת ייחודית", /\/avatar\/[0-9a-f-]{36}\.(webp|jpg)$/.test(a1 ?? ""), a1);
await avatarFile.setInputFiles({ name: "b.png", mimeType: "image/png", buffer: await photo(500, 500, "#8b5cf6") });
check("החלפה מקבלת כתובת חדשה", await until(async () => ((await row()).avatar_key ?? a1) !== a1));

/* ── 6. רקע: "מעלים..." ואז החלפה מתעדכנת ── */
await girl.route("**/*", async (route) => {
  if (route.request().method() === "PUT") await new Promise((res) => setTimeout(res, 1500));
  await route.continue();
});
await girl.locator("[data-testid=bg-upload-input]").setInputFiles({ name: "bg.png", mimeType: "image/png", buffer: await photo(400, 800, "#fde68a") });
check("רקע: רואים 'מעלים...' בזמן ההעלאה", await until(async () => (await girl.locator("[data-testid=bg-photo-row] [data-testid=uploading-veil]").count()) === 1, 4000));
check("רקע נשמר", await until(async () => !!(await row()).bg_key));
await girl.unroute("**/*");
const g1 = (await row()).bg_key;
await girl.locator("[data-testid=bg-upload-input]").setInputFiles({ name: "bg2.png", mimeType: "image/png", buffer: await photo(400, 800, "#bae6fd") });
check("החלפת רקע נשמרת בכתובת חדשה", await until(async () => ((await row()).bg_key ?? g1) !== g1));
await b.goto(fresh(), { waitUntil: "networkidle" });
const bgNow = await b.locator("[data-testid=store-bg-photo]").evaluate((el) => getComputedStyle(el).backgroundImage);
check("והדוכן מציג את הרקע החדש", bgNow.includes((await row()).bg_key));

/* ── 7. אחרי רענון ההגדרות מציגות את מה שנשמר ── */
await girl.reload();
await girl.waitForSelector("[data-testid=cover-picker]", { timeout: 20000 });
const heroAfter = await girl.locator("[data-testid=cover-hero] img").getAttribute("src");
check("אחרי רענון: הקאבר בהגדרות הוא השמור", !!heroAfter && heroAfter.includes((await row()).cover_key));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} covers checks passed`);
await db.query("update stores set cover_key=$2, avatar_key=$3, bg_key=$4, bg_pattern=$5 where id=$1",
  [store.id, saved.cover_key, saved.avatar_key, saved.bg_key, saved.bg_pattern]);
await browser.close();
await db.end();
process.exit(failed.length ? 1 : 0);
