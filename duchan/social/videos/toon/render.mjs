// node render.mjs <סצנה> <תיקיית עבודה> [זמנים לבדיקה]. דורש audio/v.mp3 ו-env.json (עוצמת הקול לכל פריים).
import { createRequire } from "module"; import { readFileSync, mkdirSync, rmSync } from "fs"; import path from "path";
const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright");
const [, , name, work, only] = process.argv; const env = JSON.parse(readFileSync(`${work}/env.json`)); const { draw, DUR, O } = await import(path.resolve(import.meta.dirname, `${name}.mjs`));
const { brand } = await import("./brand.mjs"); const paint = process.env.BRIGHT ? (h) => h : (h) => brand(h);
const voice = (T) => env[Math.round((T - O) * 30)] ?? 0; const f64 = (f) => readFileSync(f).toString("base64"); const F = process.env.FONTS;
const css = `@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/heb.woff2`)});unicode-range:U+0590-05FF,U+20AA}@font-face{font-family:H;font-weight:100 900;src:url(data:font/woff2;base64,${f64(`${F}/lat.woff2`)})}*{margin:0}svg{display:block;font-family:H;direction:rtl}`;
const times = only ? only.split(",").map(Number) : Array.from({ length: Math.round(DUR * 30) }, (_, i) => i / 30); const out = `${work}/${only ? "test" : "frames"}`; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const N = only ? 2 : 3;
await Promise.all(Array.from({ length: N }, async (_, w) => { const p = await (await b.newContext({ viewport: { width: 1080, height: 1920 } })).newPage(); await p.setContent(`<style>${css}</style><svg id="s" width="1080" height="1920" viewBox="0 0 1080 1920"><text>אa₪</text></svg>`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
  for (let i = w; i < times.length; i += N) { await p.evaluate((h) => { document.getElementById("s").innerHTML = h; }, paint(draw(times[i], voice))); await p.screenshot({ path: `${out}/${only ? `t${String(i).padStart(2, "0")}` : String(i).padStart(5, "0")}.jpg`, type: "jpeg", quality: 93 }); } }));
await b.close(); console.log(times.length, "frames");
