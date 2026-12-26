// ההדפס של סקוויש החמאה (PNG שקוף). מריצים מ-supabase/tests/local-stack: node ../../../social/videos/studio/butter_label.mjs <tex/butter.png>
import { createRequire } from "module"; import fs from "fs";
const { chromium } = createRequire(process.cwd() + "/")("playwright");
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await b.newPage({ viewport: { width: 1200, height: 312 } });
await p.setContent(`<style>*{margin:0}body{height:312px;position:relative;color:#1767a6;font-family:Arial,"Liberation Sans",sans-serif;background:transparent}
.b{position:absolute;right:50px;top:92px;font-weight:700;font-size:186px;line-height:1;transform-origin:right;transform:scaleX(.86)}.s{position:absolute;right:250px;top:34px;font-weight:700;font-size:54px;letter-spacing:2px}
.o{position:absolute;left:130px;top:44px;font-weight:700;font-size:140px;line-height:1;transform-origin:left;transform:scaleX(.8)}.n{position:absolute;left:56px;top:200px;font-size:52px;transform-origin:left;transform:scaleX(.86);white-space:nowrap}</style>
<div class=s>SALTED</div><div class=b>BUTTER</div><div class=o>4oz.</div><div class=n>NET WT. (113 G)</div>`);
await p.screenshot({ path: process.argv[2], omitBackground: true }); await b.close();
