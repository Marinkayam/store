// מצלם את המסכים האמיתיים של האפליקציה (דוכן הדגמה בסביבה המקומית) ומכין שלטים ומדבקות לסט.
// שימוש, מתוך supabase/tests/local-stack: node screens.mjs <out> <fonts> <phone> <slug>
import { chromium } from "playwright";
import { readFileSync } from "fs";
import { verifyPhone } from "./sms-helper.mjs";
const [OUT, FONTS, PHONE, SLUG] = process.argv.slice(2), B = "http://localhost:3777";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const init = () => { try { localStorage.setItem("duchan-cookies-ok", "1"); localStorage.setItem("kupa-quiet", "1"); } catch {} };
const tidy = async (p) => {
  await p.addStyleTag({ content: "[aria-label*='נגישות'],[data-testid*='a11y'],button[aria-label='עזרה']{display:none!important} *{caret-color:transparent!important;animation:none!important;transition:none!important}" });
  await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (n.nodeValue.includes("localhost:3777")) n.nodeValue = n.nodeValue.replaceAll("localhost:3777", "duchan.app"); });
  await p.waitForTimeout(300);
};
const V = { width: 390, height: 844 };
{ // הדוכן כמו שקונים רואים, כולל כל הגלילה
  const c = await b.newContext({ viewport: V, deviceScaleFactor: 2 }); await c.addInitScript(init); const p = await c.newPage();
  await p.goto(`${B}/${SLUG}`); await p.waitForTimeout(2500); await tidy(p);
  await p.evaluate(async () => { for (let y = 0; y < 3000; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
  await p.setViewportSize({ width: 390, height: 1500 }); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/stall-tall.png` });
}
{ // מסך השיתוף
  const c = await b.newContext({ viewport: V, deviceScaleFactor: 2 }); await c.addInitScript(init); const p = await c.newPage();
  await p.goto(`${B}/login`); await verifyPhone(p, PHONE); await p.waitForURL("**/dashboard", { timeout: 20000 });
  await p.goto(`${B}/dashboard/settings#share`); await p.waitForSelector("[data-testid=share-link]"); await p.waitForTimeout(1200); await tidy(p); await p.screenshot({ path: `${OUT}/share.png` });
}
const f = (w, s) => `@font-face{font-family:H;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`${FONTS}/heebo-${s}-${w}-normal.woff2`).toString("base64")})${s === "hebrew" ? ";unicode-range:U+0590-05FF,U+20AA" : ""}}`;
const big = (s, r) => `@font-face{font-family:HB;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(`${process.env.HEEBO}/${s}.woff2`).toString("base64")})${r}}`;
const css = [200, 300, 400, 500].map((w) => f(w, "latin") + f(w, "hebrew")).join("") + big("lat", "") + big("heb", ";unicode-range:U+0590-05FF,U+20AA");
const c = await b.newContext({ viewport: V, deviceScaleFactor: 2 }); const p = await c.newPage();
const art = async (name, w, h, html, bg = "transparent") => {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<style>${css}*{margin:0;box-sizing:border-box}html,body{background:${bg};font-family:HB}</style><div dir="rtl" style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">${html}</div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(80); await p.screenshot({ path: `${OUT}/${name}.png`, omitBackground: true });
};
await art("sign", 900, 330, `<div style="font-size:270px;font-weight:900;color:#4a2f22;letter-spacing:-6px;line-height:1">דוכן</div>`);
for (const n of [12, 15, 9, 14, 10]) await art(`tag-${n}`, 240, 170, `<div style="font-size:104px;font-weight:800;color:#3b2a22" dir="ltr">₪${n}</div>`);
await art("jar-label", 520, 300, `<div style="width:500px;height:280px;border:7px solid #5b3e78;border-radius:26px;background:#fffaf0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#5b3e78"><div style="font-size:92px;font-weight:900;line-height:1">הקופה שלי</div><svg width="90" height="60" viewBox="0 0 24 22" style="margin-top:16px"><path d="M12 20 C-4 9 5 -1 12 5 C19 -1 28 9 12 20z" fill="#ef7d86"/></svg></div>`);
await art("card", 760, 300, `<div style="font-size:112px;font-weight:800;color:#3b2a22;letter-spacing:-2px" dir="ltr">duchan.app</div>`);
await art("heart", 300, 280, `<svg width="280" height="260" viewBox="0 0 24 22"><path d="M12 20.5 C-4 9 5 -1 12 5 C19 -1 28 9 12 20.5z" fill="#fff"/></svg>`);
// מסך נעול: השעה, ואז ההתראה האמיתית של האפליקציה (lib/store-notify.ts)
const lock = (n) => `<div style="position:absolute;inset:0;background:radial-gradient(110% 60% at 15% 95%,#e7a9bd 0,transparent 60%),radial-gradient(120% 70% at 95% 60%,#a583d0 0,transparent 65%),linear-gradient(170deg,#4d3a76,#7a5fae 60%,#8c6fbf)"></div>
 <div style="position:absolute;top:92px;width:100%;text-align:center;color:#fff"><div style="font-size:21px;font-weight:600">יום שלישי, 5 בינואר</div><div style="font-size:96px;font-weight:600;line-height:1;letter-spacing:-3px" dir="ltr">16:20</div></div>
 ${n ? `<div style="position:absolute;top:300px;right:12px;left:12px;background:rgba(255,255,255,.93);border-radius:26px;padding:17px 16px;display:flex;gap:13px;align-items:center"><img src="data:image/png;base64,${readFileSync(process.env.ICON).toString("base64")}" style="width:52px;height:52px;border-radius:13px"><div style="flex:1"><div style="display:flex;justify-content:space-between;font-size:18px;font-weight:800;color:#1d1a22"><span>הזמנה חדשה בדוכן! #8</span><span style="font-weight:400;font-size:14px;color:#77707f">עכשיו</span></div><div style="font-size:17px;color:#37313f;margin-top:3px">2 מוצרים · ₪24. נכנסים לראות מי הזמין.</div></div></div>` : ""}`;
await art("lock-0", 390, 844, lock(false)); await art("lock-1", 390, 844, lock(true));
await b.close();
