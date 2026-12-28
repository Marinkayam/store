// תמונות השיתוף של המדריכים לקריאה (public/og/<slug>.png): הציור של המדריך, הכותרת, duchan.app.
// מול אתר מקומי: node scripts/guide-og.mjs [slug,...]. למדריך עם סרטון התמונה היא של הסרטון (social/videos/toon/thumbs.mjs).
import { createRequire } from "module";
const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3777", only = process.argv[2]?.split(",");
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }), p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" })).newPage();
await p.goto(`${BASE}/guides`);
const slugs = only ?? await p.$$eval("[data-testid=guide-link]", (l) => l.map((a) => a.getAttribute("href").split("/").pop()));
for (const s of slugs) {
  await p.goto(`${BASE}/guides/${s}`); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => {
    const h = document.querySelector("header"), art = h.querySelector("[data-scene]"), svg = (art.tagName === "svg" ? art : art.closest("svg") ?? art).cloneNode(true), t = document.querySelector("h1").textContent, bg = getComputedStyle(h).backgroundColor;
    svg.removeAttribute("class"); svg.style.cssText = "width:620px;height:560px";
    const box = document.createElement("div"); box.style.cssText = `position:fixed;inset:0;z-index:9999;background:${bg};display:flex;align-items:center;gap:30px;padding:0 60px;color:#4A3B2F`;
    box.innerHTML = `<div style="flex:1"><div style="font-size:${t.length > 26 ? 56 : 66}px;font-weight:800;line-height:1.12;text-wrap:balance">${t}</div><div dir="ltr" style="display:inline-block;margin-top:34px;background:#4A3B2F;color:#fff;font-size:32px;font-weight:700;padding:14px 24px">duchan.app</div></div>`;
    box.append(svg); document.body.append(box);
  });
  await p.waitForTimeout(150); await p.screenshot({ path: `public/og/${s}.png` }); console.log(s);
}
await b.close();
