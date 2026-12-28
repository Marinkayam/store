// E2E: דף הבית, יום אחד בדוכן (/). בונים דוכן בגלילה, והשם והצבע עוברים להרשמה ולדוכן עצמו.
// מרינה, 28.12.2026: "דף נחיתה יפה... להפוך את הכול לחוויה אחת גדולה".
import { chromium } from "playwright";
import { mkdirSync } from "fs";
const BASE = process.env.BASE ?? "http://localhost:3777", SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let ok = 0, bad = 0; const check = (n, v, x = "") => { v ? ok++ : bad++; console.log(`${v ? "PASS" : "FAIL"}: ${n}${x !== "" ? ` — ${x}` : ""}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...o }), p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); await p.goto(`${BASE}/`); await p.waitForTimeout(500); const n = p.locator("[data-testid=cookie-note] button"); if (await n.count()) await n.first().click(); return p; };
const at = (p) => p.getAttribute(".st-stage", "data-at"), t = (p, id) => p.locator(`[data-testid=${id}]`);
const to = async (p, n) => { const pays = t(p, "start-parent-pays"); if (await pays.count()) await pays.click(); await t(p, "start-next").click(); await p.waitForFunction((x) => document.querySelector(".st-stage").dataset.at === x, String(n), { timeout: 5000 }); await still(p); };
/** מחכים שהגלילה תיעצר. לחיצה באמצע גלילה גורמת ל-Playwright לגלול בעצמו ולדלג תחנה. */
const still = async (p) => { let y = -1; for (let i = 0; i < 40; i++) { const n = await p.evaluate(() => scrollY); if (n === y) break; y = n; await p.waitForTimeout(150); } await p.waitForTimeout(350); };
{ // בונים באמת
  const p = await open(), name = `דוכן ${Math.random().toString(36).slice(2, 7)}`;
  await t(p, "start-name").fill(name); check("השם מופיע על השלט", (await t(p, "start-sign").textContent()) === name);
  await to(p, 1); for (const g of ["squish", "bracelet", "book", "plant"]) await t(p, `start-good-${g}`).click();
  check("שלושה על המדף, הרביעי מחליף את הראשון", (await t(p, "start-good-squish").getAttribute("aria-pressed")) === "false" && (await p.locator("[data-testid^=start-good-][aria-pressed=true]").count()) === 3);
  await to(p, 2); await t(p, "start-color-mint").click(); check("הסוכך מחליף צבע", (await p.locator('.st-tint[fill="#94C2AC"]').count()) === 4);
  await to(p, 3); const pc = async () => p.locator(".st-capbox [data-on]").textContent(), shut = () => p.locator(".st-shutter[data-shut]").count(), par = await pc();
  check("הורים: מחיר, תרומה, ולמה צריך אותם", /₪\d+ פעם אחת/.test(par) && par.includes("תרומה") && par.includes("אין ביט או פייבוקס")); check("הדוכן סגור", (await shut()) === 1 && (await t(p, "start-next").count()) === 0);
  await t(p, "start-parent-pays").click(); await p.waitForTimeout(500); check("לחצו על תשלום: עדיין סגור, בודקים שהכסף הגיע", (await shut()) === 1 && (await t(p, "start-pay").textContent()).includes("בודקים שהכסף הגיע"));
  await p.waitForSelector("[data-testid=start-next]"); check("הכסף הגיע: הדוכן נפתח", (await shut()) === 0 && (await pc()).includes("הדוכן נפתח!"));
  await to(p, 4); await p.waitForTimeout(1500); await t(p, "start-friend-cat").click({ force: true }); check("לוחצים על חבר: הזמנה חדשה", ((await t(p, "start-order").textContent()) ?? "").includes("החתול"));
  const moved = await p.evaluate(() => { document.querySelector("[data-testid=start-friend-cookie]").scrollIntoView({ inline: "center", block: "nearest" }); const e = document.querySelector(".st-stage"); e.scrollLeft = -40; e.scrollTop = 30; return [e.scrollLeft, e.scrollTop, Math.round(e.getBoundingClientRect().left)]; }); check("הבמה לא זזה הצידה", moved.every((v) => v === 0), moved.join());
  await to(p, 5); check("הסכום הוא מה שנמכר (8+12+14)", (await pc()).includes("₪34"));
  await to(p, 6); check("למה הדוכן לא בגוגל, ואיך כן מגיעים", (await pc()).includes("שומרים עליכם") && (await t(p, "start-safe").textContent()).includes("מילת הקוד"));
  await to(p, 7); await t(p, "start-open").click(); await p.waitForURL("**/onboarding"); await p.waitForTimeout(400);
  check("השם מחכה בהרשמה", (await p.inputValue("#stall-name")) === name);
  await p.locator("input[type=password], input[autocomplete=new-password]").first().fill("tapuach12"); const [res] = await Promise.all([p.waitForResponse((r) => r.url().endsWith("/api/stores") && r.request().method() === "POST"), t(p, "ob-save").click()]);
  check("הדוכן נפתח בצבע שבחרו", res.ok() && res.request().postDataJSON().theme === "mint", res.status()); check("בלי שגיאות", !p.errs.length, p.errs.join());
}
{ // ההאדר, והחץ בכפתור
  const p = await open(), mute = t(p, "start-sound"); await mute.click(); check("רמקול: לחיצה משתיקה, ושוב מפעילה", (await mute.getAttribute("aria-pressed")) === "false" && (await mute.click(), (await mute.getAttribute("aria-pressed")) === "true"));
  const box = await p.evaluate(() => [...document.querySelectorAll("[data-testid=start-header] > a:first-child, [data-testid=start-header] > button")].map((e) => { const r = e.getBoundingClientRect(); return [r.height, r.top + r.height / 2]; }));
  check("האדר: לוגו, צליל וכפתור על אותו קו, ונוחים ללחיצה", box.length === 3 && box.every(([h, m]) => h >= 40 && Math.abs(m - box[0][1]) < 1), JSON.stringify(box));
  const bar = () => p.evaluate(() => { const e = document.querySelector("[data-testid=start-bar]"), r = e.getBoundingClientRect(); return [r.top, r.width === innerWidth, getComputedStyle(e).backgroundColor, [...e.querySelectorAll("a,button")].filter((x) => x.offsetWidth).map((x) => x.textContent || x.getAttribute("aria-label")).join("|")].join(" "); });
  const top = await bar(); await p.evaluate(() => scrollTo(0, innerHeight * 5.3)); await p.waitForTimeout(700); const night = await bar(); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
  check("האדר: אותו פס בכל הדף, גם בלילה וגם בסוף", top === night && top === (await bar()) && top.startsWith("0 true"), top);
  await t(p, "home-start").click(); await p.waitForURL("**/onboarding"); check("הכפתור למעלה מוביל להרשמה", true);
}
{ // רק גוללים, בלי לגעת בכלום
  const p = await open(); for (let i = 0; i < 7; i++) { await p.mouse.wheel(0, 640); await p.waitForTimeout(350); }
  check("בלי שם: על השלט 'הדוכן שלכם', לא שם חתוך", (await t(p, "start-sign").textContent()) === "הדוכן שלכם");
  check("גלילה בלבד: מגיעים לסוף, והמדף התמלא", (await at(p)) === "7" && (await p.locator("[data-testid^=start-good-][aria-pressed=true]").count()) === 3, await at(p));
  await t(p, "start-open").click(); await p.waitForURL("**/onboarding"); await p.waitForTimeout(300); check("בלי שם: שדה ריק, לא שם לדוגמה", (await p.inputValue("#stall-name")) === "");
}
await Promise.all([[320, 568], [360, 640], [390, 844], [768, 1024], [1280, 800]].map(async ([w, h]) => { // הכול נכנס למסך
  const p = await open({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }); let why = [];
  for (let i = 0; i < 8; i++) {
    if (i) await to(p, i);
    why.push(...await p.evaluate(() => { const o = [], r = (e) => e.getBoundingClientRect(), cap = document.querySelector(".st-capbox [data-on]"), kids = [...cap.children].map(r), box = r(document.querySelector(".st-capbox")), sign = r(document.querySelector("[data-testid=start-sign]")), btn = r(document.querySelector("[data-testid=start-next],[data-testid=start-open],[data-testid=start-parent-pays]")), n = document.querySelector(".st-stage").dataset.at;
      if ([...cap.querySelectorAll('p,h1,h2')].some((e) => e.scrollHeight > e.clientHeight + 3)) o.push(`${n}: טקסט חתוך`); if (kids.at(-1).bottom > sign.top) o.push(`${n}: טקסט על השלט`); const head = r(document.querySelector('[data-testid=start-bar]')); if (kids[0].top - head.bottom < 10) o.push(`${n}: כותרת צמודה להאדר (${Math.round(kids[0].top - head.bottom)})`); if (kids.some((k) => k.left < 8 || k.right > innerWidth - 8)) o.push(`${n}: טקסט בקצה`); if (btn.bottom > innerHeight) o.push(`${n}: כפתור מחוץ למסך`);
      const ctl = document.querySelector(".st-ground .st-cap[data-on]"); if (ctl) for (const k of ctl.children) if (r(k).bottom > btn.top + 1) { o.push(`${n}: תוכן על הכפתור`); break; }
      const hb = document.querySelector('[data-testid=start-header]'); if (hb.scrollWidth > hb.clientWidth || [...hb.children].some((e) => e.offsetWidth && (r(e).left < 12 || r(e).right > innerWidth - 12))) o.push(`${n}: האדר צפוף`); if (document.documentElement.scrollWidth > innerWidth) o.push(`${n}: גלישה לצד`); return o; }));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${i}.png` });
  }
  check(`${w}×${h}: הכול נכנס, בכל שמונה התחנות`, !why.length, why.join(" · "));
}));
{ // מה שהיה בדף הבית הקודם וחייב להישאר
  const p = await open(); check("שדה מילת הקוד נראה בלי לגלול", await p.locator("[data-testid=home-find] input").isVisible()); check("ברור איך חוזרים לדוכן קיים", (await t(p, "home-login").isVisible()) && (await t(p, "home-login").textContent()) === "יש לי כבר דוכן");
  const two = await p.evaluate(() => ["home-login", "home-start"].map((k) => { const e = document.querySelector(`[data-testid=${k}]`), c = getComputedStyle(e); return [e.offsetHeight, parseFloat(c.borderTopWidth) > 0, c.backgroundColor !== "rgba(0, 0, 0, 0)"].join(); })); const mid = await p.evaluate(() => { const y = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }, h = document.querySelector("[data-testid=start-header]"); const ink = [...h.querySelector("a svg").children].map((e) => e.getBoundingClientRect()); return Math.abs((Math.min(...ink.map((r) => r.top)) + Math.max(...ink.map((r) => r.bottom))) / 2 - y(document.querySelector("[data-testid=home-start]"))); }); check("הלוגו והכפתורים על אותו קו אמצע", mid < 1.5, mid.toFixed(1));
  check("שני כפתורים של ממש בהאדר, באותו גובה", two[0] === two[1] && two[0] === "40,true,true", two.join(" / "));
  await p.goto(`${BASE}/start?ref=abcde`); check("/start מוביל לדף הבית, עם ההפניה", new URL(p.url()).pathname === "/" && p.url().includes("ref=abcde"), p.url());
  const r = await (await fetch(`${BASE}/`)).text(); check("דף הבית גלוי לגוגל", !/name="robots" content="[^"]*noindex/.test(r) && r.includes("בואו נבנה דוכן"));
}
{ const p = await open({ reducedMotion: "reduce" }); for (let i = 1; i < 8; i++) await to(p, i); check("פחות תנועה: עובד עד הסוף", (await at(p)) === "7" && !p.errs.length); }
await b.close(); console.log(`\n${ok}/${ok + bad} עברו`); process.exit(bad ? 1 : 0);
