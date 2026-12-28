// התמונות של המותג, מהלוגו שבקוד (app/start/art.tsx): אייקון האפליקציה ותמונת השיתוף.
// מול אתר מקומי: PW=<e2e.mjs> node scripts/brand-images.mjs <תיקיית יעד>   (public כדי להחליף את מה שבאתר)
import { createRequire } from "module"; import { mkdirSync, writeFileSync } from "fs";
const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright"), out = process.argv[2]; mkdirSync(out, { recursive: true });
const BASE = process.env.BASE ?? "http://localhost:3777", DP = "#756192", MU = "#E9C979", CR = "#FFFBF4";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }), p = await (await b.newContext({ viewport: { width: 1200, height: 844 }, reducedMotion: "reduce" })).newPage();
await p.goto(BASE); await p.evaluate(() => document.fonts.ready); await p.fill("[data-testid=start-name]", "הדוכן שלכם");
await p.evaluate(() => { const t = document.querySelector("[data-testid=start-world]"); scrollTo(0, t.offsetTop + t.offsetHeight - innerHeight); }); await p.waitForTimeout(1500);
const { logo, dalet, box, stall } = await p.evaluate(() => {
  const l = document.querySelector("[data-testid=start-header] a svg"), d = [...l.querySelectorAll("g path")].at(-1), r = d.getBBox(), m = d.transform.baseVal.consolidate().matrix;
  return { logo: l.outerHTML, dalet: d.getAttribute("d"), box: [r.x, r.y, r.width, r.height, m.a], stall: document.querySelector("[data-testid=start-stall]").outerHTML };
});
// אפשרות שלא נבחרה: ד' בכתב היד, עם הקו. הציור בתוך 80% האמצעיים, כי אנדרואיד חותך לעיגול
const k = 300 / box[3], w = box[2] * k, x = 256 - w / 2, y = 88;
const icon = (bg, ink, line) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/><path transform="translate(${(x - box[0] * k).toFixed(1)} ${(y - box[1] * k).toFixed(1)}) scale(${k.toFixed(4)})" d="${dalet}" fill="${ink}"/><path d="M128 424 Q190 398 256 412 T386 402" fill="none" stroke="${line}" stroke-width="30" stroke-linecap="round"/></svg>`;
const shot = async (html, W, H, file, scale = 1) => { const q = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale })).newPage(); await q.setContent(`<style>*{margin:0}svg{display:block}</style>${html}`); await q.screenshot({ path: `${out}/${file}` }); await q.close(); };
// האייקון שמרינה בחרה (28.12.2026): המילה "דוכן" על סגול. נשארת בתוך העיגול שאנדרואיד חותך
const inner = logo.replace(/^<svg[^>]*>|<\/svg>$/g, ""), word = (bg, ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/><svg x="78" y="162" width="356" height="194" viewBox="1.5 9 68 37">${inner.replaceAll(DP, ink)}</svg></svg>`;
const A = icon(DP, "#fff", MU), B = icon(CR, DP, MU), pick = word(DP, "#ffffff");
writeFileSync(`${out}/icon.svg`, pick); for (const [f, n] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]]) await shot(pick.replace("<svg ", `<svg width="${n}" height="${n}" `), n, n, f);
if (process.env.BOTH) { await shot(A.replace("<svg ", '<svg width="512" height="512" '), 512, 512, "icon-a.png"); await shot(B.replace("<svg ", '<svg width="512" height="512" '), 512, 512, "icon-b.png"); await shot(word(DP, "#ffffff").replace("<svg ", '<svg width="512" height="512" '), 512, 512, "icon-c.png"); await shot(word(CR, DP).replace("<svg ", '<svg width="512" height="512" '), 512, 512, "icon-d.png"); }
// תמונת השיתוף: בתוך האתר, כדי שהצבעים והגופן יהיו אותם צבעים וגופן
await p.setViewportSize({ width: 1200, height: 630 });
await p.evaluate(({ logo, stall }) => {
  const e = document.createElement("div"); e.className = "st-stage"; e.style.cssText = "position:fixed;inset:0;z-index:9999;background:#FFFBF4;color:#262626;overflow:hidden";
  e.innerHTML = `<div style="position:absolute;left:-90px;top:-70px;width:760px;height:760px;border-radius:50%;background:#EDE5F3"></div><div style="position:absolute;left:0;right:0;bottom:0;height:86px;background:#DDDCBC"></div><div style="position:absolute;left:30px;bottom:22px;width:640px;height:584px" id="ogs">${stall}</div><div style="position:absolute;right:62px;top:92px;width:430px;text-align:right"><div id="ogl">${logo}</div><p style="font-size:46px;font-weight:800;line-height:1.22;margin-top:34px">פותחים חנות קטנה<br>ומוכרים לחברים</p><span dir="ltr" style="display:inline-block;margin-top:30px;background:#756192;color:#fff;font-size:34px;font-weight:700;padding:10px 24px">duchan.app</span></div>`;
  document.body.append(e); const l = e.querySelector("#ogl svg"); l.setAttribute("class", ""); l.style.cssText = "height:178px;width:auto;display:block"; const s = e.querySelector("#ogs svg"); s.setAttribute("class", ""); s.style.cssText = "width:100%;height:100%;overflow:visible";
}, { logo, stall }); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/og.png` }); await b.close(); console.log("ok");
