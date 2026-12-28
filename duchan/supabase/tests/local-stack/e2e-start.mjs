// E2E: דף הנחיתה (/start). בונים דוכן בגלילה, והשם והצבע עוברים להרשמה ולדוכן עצמו.
// מרינה, 28.12.2026: "דף נחיתה יפה... להפוך את הכול לחוויה אחת גדולה".
import { chromium } from "playwright";
import { mkdirSync } from "fs";
const BASE = process.env.BASE ?? "http://localhost:3777", SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let ok = 0, bad = 0; const check = (n, v, x = "") => { v ? ok++ : bad++; console.log(`${v ? "PASS" : "FAIL"}: ${n}${x !== "" ? ` — ${x}` : ""}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...o }), p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); await p.goto(`${BASE}/start`); await p.waitForTimeout(500); const n = p.locator("[data-testid=cookie-note] button"); if (await n.count()) await n.first().click(); return p; };
const at = (p) => p.getAttribute(".st-stage", "data-at"), t = (p, id) => p.locator(`[data-testid=${id}]`);
const to = async (p, n) => { await t(p, "start-next").click(); await p.waitForFunction((x) => document.querySelector(".st-stage").dataset.at === x, String(n), { timeout: 5000 }); await p.waitForTimeout(500); };
{ // בונים באמת
  const p = await open(), name = `דוכן ${Math.random().toString(36).slice(2, 7)}`;
  await t(p, "start-name").fill(name); check("השם מופיע על השלט", (await t(p, "start-sign").textContent()) === name);
  await to(p, 1); for (const g of ["squish", "bracelet", "book", "plant"]) await t(p, `start-good-${g}`).click();
  check("שלושה על המדף, הרביעי מחליף את הראשון", (await t(p, "start-good-squish").getAttribute("aria-pressed")) === "false" && (await p.locator("[data-testid^=start-good-][aria-pressed=true]").count()) === 3);
  await to(p, 2); await t(p, "start-color-mint").click(); check("הסוכך מחליף צבע", (await p.locator('.st-tint[fill="#94C2AC"]').count()) === 4);
  await to(p, 3); await p.waitForTimeout(1500); await t(p, "start-friend-cat").click({ force: true }); check("לוחצים על חבר: הזמנה חדשה", ((await t(p, "start-order").textContent()) ?? "").includes("החתול"));
  await to(p, 4); check("הסכום הוא מה שנמכר (8+12+14)", (await p.locator(".st-capbox [data-on]").textContent()).includes("₪34"));
  await to(p, 5); check("למה הדוכן לא בגוגל, ואיך כן מגיעים", (await p.locator(".st-capbox [data-on]").textContent()).includes("שומרים עליכם") && (await t(p, "start-safe").textContent()).includes("מילת הקוד"));
  await to(p, 6); const par = await p.locator(".st-capbox [data-on]").textContent(); check("להורים: אישור ומחיר", par.includes("אישור של הורה") && /₪\d+ פעם אחת/.test(par));
  await to(p, 7); await t(p, "start-open").click(); await p.waitForURL("**/onboarding"); await p.waitForTimeout(400);
  check("השם מחכה בהרשמה", (await p.inputValue("#stall-name")) === name);
  await p.locator("input[type=password], input[autocomplete=new-password]").first().fill("tapuach12"); const [res] = await Promise.all([p.waitForResponse((r) => r.url().endsWith("/api/stores") && r.request().method() === "POST"), t(p, "ob-save").click()]);
  check("הדוכן נפתח בצבע שבחרו", res.ok() && res.request().postDataJSON().theme === "mint", res.status()); check("בלי שגיאות", !p.errs.length, p.errs.join());
}
{ // רק גוללים, בלי לגעת בכלום
  const p = await open(); for (let i = 0; i < 7; i++) { await p.mouse.wheel(0, 640); await p.waitForTimeout(350); }
  check("בלי שם: על השלט 'הדוכן שלכם', לא שם חתוך", (await t(p, "start-sign").textContent()) === "הדוכן שלכם");
  check("גלילה בלבד: מגיעים לסוף, והמדף התמלא", (await at(p)) === "7" && (await p.locator("[data-testid^=start-good-][aria-pressed=true]").count()) === 3, await at(p));
  await t(p, "start-open").click(); await p.waitForURL("**/onboarding"); await p.waitForTimeout(300); check("בלי שם: שדה ריק, לא שם לדוגמה", (await p.inputValue("#stall-name")) === "");
}
for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [1280, 800]]) { // הכול נכנס למסך
  const p = await open({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }); let why = [];
  for (let i = 0; i < 8; i++) {
    if (i) await to(p, i);
    why.push(...await p.evaluate(() => { const o = [], r = (e) => e.getBoundingClientRect(), cap = document.querySelector(".st-capbox [data-on]"), kids = [...cap.children].map(r), box = r(document.querySelector(".st-capbox")), sign = r(document.querySelector("[data-testid=start-sign]")), btn = r(document.querySelector("[data-testid=start-next],[data-testid=start-open]")), n = document.querySelector(".st-stage").dataset.at;
      if (kids.at(-1).bottom > sign.top) o.push(`${n}: טקסט על השלט`); if (kids[0].top < 40) o.push(`${n}: טקסט על הכותרת`); if (kids.some((k) => k.left < 8 || k.right > innerWidth - 8)) o.push(`${n}: טקסט בקצה`); if (btn.bottom > innerHeight) o.push(`${n}: כפתור מחוץ למסך`);
      const ctl = document.querySelector(".st-ground .st-cap[data-on]"); if (ctl) for (const k of ctl.children) if (r(k).bottom > btn.top + 1) { o.push(`${n}: תוכן על הכפתור`); break; }
      if (document.documentElement.scrollWidth > innerWidth) o.push(`${n}: גלישה לצד`); return o; }));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${i}.png` });
  }
  check(`${w}×${h}: הכול נכנס, בכל שמונה התחנות`, !why.length, why.join(" · "));
}
{ const p = await open({ reducedMotion: "reduce" }); for (let i = 1; i < 8; i++) await to(p, i); check("פחות תנועה: עובד עד הסוף", (await at(p)) === "7" && !p.errs.length); }
await b.close(); console.log(`\n${ok}/${ok + bad} עברו`); process.exit(bad ? 1 : 0);
