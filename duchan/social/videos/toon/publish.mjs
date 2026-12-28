// מעלה סרטון לדף המדריכים בצעד אחד:
//   node publish.mjs <slug של המדריך> <out.mp4> <כתוביות.srt> <מי השחקן: תות|חתול|עוגייה|...>
// יוצר public/videos/guides/<slug>.mp4 ו-.vtt, ורושם ב-lib/guide-videos.json. אחר כך: node thumbs.mjs ../../../public/videos/guides <slug>
import { execFileSync } from "child_process"; import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"; import path from "path";
const [, , slug, mp4, srt, actor] = process.argv; if (!actor) { console.error("node publish.mjs <slug> <out.mp4> <x.srt> <שחקן>"); process.exit(1); }
const R = path.resolve(import.meta.dirname, "../../.."), D = `${R}/public/videos/guides`, J = `${R}/lib/guide-videos.json`; mkdirSync(D, { recursive: true });
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", mp4, "-vf", "scale=720:-2", "-c:v", "libx264", "-crf", "26", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", `${D}/${slug}.mp4`]);
const cues = readFileSync(srt, "utf8").trim().split(/\r?\n\r?\n/).map((c) => c.split(/\r?\n/).slice(1));
writeFileSync(`${D}/${slug}.vtt`, `WEBVTT\n\n${cues.map(([t, ...l]) => `${t.replace(/,/g, ".")} line:88%\n${l.join("\n")}`).join("\n\n")}\n`);
const seconds = Math.round(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${D}/${slug}.mp4`]).toString()));
const data = existsSync(J) ? JSON.parse(readFileSync(J)) : {};
data[slug] = { seconds, at: data[slug]?.at ?? new Date().toISOString().slice(0, 19) + "Z", actor, says: cues.map(([, ...l]) => l.join(" ")).join(" ") };
writeFileSync(J, JSON.stringify(data, null, 2) + "\n"); console.log(slug, seconds, "שניות");
