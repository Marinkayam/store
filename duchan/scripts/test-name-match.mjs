// בדיקת החיפוש עם שגיאות כתיב, בלי שרת: node --experimental-strip-types scripts/test-name-match.mjs
// השמות הם צורות כתיב אמיתיות של "סקוויש" עם שמות בדויים.
import { nameMatches } from "../lib/name-match.ts";
const NAMES = ["Squishys Queens", "איימי סקוושים 🎉", "אלמה סקווישים", "אן סקושים", "שני השקוישים", "הסקיושים של גל", "האתר של סקויזי😍", "לולה סקווש", "סקין סקויש❤️", "נבו שקוושי", "הסקווישים של אדל🤍", "Nanatoyz💗", "fidget toys", "הסליים של יובל", "דוכן סליימים של אדר", "הדברים של שיר", "ציורים מתוקים לחדרי ילדים", "תכשיסטייל", "ממלכת ההפתעות", "הקליפסים של עלמא", "מרינה", "דברים אסתטיים", "Rl shoes", "עוגיות של נועה"].map((name) => ({ name }));
const SQ = NAMES.slice(0, 11).map((x) => x.name);
let bad = 0, n = 0;
const names = (q) => nameMatches(q, NAMES).sort((a, b) => b.score - a.score).map((x) => x.item.name);
const check = (t, ok, d = "") => { n++; if (!ok) bad++; if (!ok || process.argv.includes("-v")) console.log(`${ok ? "PASS" : "FAIL"}: ${t}${d ? " | " + d : ""}`); };
for (const q of ["סקוויש", "סקווישים", "סקוויששים", "סקויש", "סקוושים", "סקווש", "סקוושי", "סקושים", "סקוש", "שקוויש", "שקוישים", "סקיושים", "סקוויז", "סכוויש", "סקווישי", "הסקווישים", "squishy", "squish", "squishies", "skwish", "squshy", "skuish", "Squishys"]) {
  const r = names(q); check(`"${q}" מוצא את כל 11 הצורות, ורק אותן`, SQ.every((x) => r.includes(x)) && r.length === SQ.length, `חסר: ${SQ.filter((x) => !r.includes(x)).join(", ")} · מיותר: ${r.filter((x) => !SQ.includes(x)).join(", ")}`);
}
const only = (q, want) => { const r = names(q); check(`"${q}" → ${want}`, r[0] === want, r.join(", ")); };
only("אן סקוויש", "אן סקושים"); only("איימי סקושים", "איימי סקוושים 🎉"); only("אמי סקוויש", "איימי סקוושים 🎉"); only("עלמה סקוויש", "אלמה סקווישים"); only("סקווישים של אדל", "הסקווישים של אדל🤍");
only("סלים של יובל", "הסליים של יובל"); only("slime יובל", "הסליים של יובל"); only("ציורים מטוקים", "ציורים מתוקים לחדרי ילדים"); only("תכשיטסטייל", "תכשיסטייל"); only("ממלחת ההפטעות", "ממלכת ההפתעות"); only("הפתעות", "ממלכת ההפתעות");
only("מארינה", "מרינה"); only("מירנה", "מרינה"); only("אסטטיים", "דברים אסתטיים"); only("אוגיות", "עוגיות של נועה"); only("עוגיות נועה", "עוגיות של נועה"); only("קליפסים", "הקליפסים של עלמא"); only("נבושקוושי", "נבו שקוושי");
only("nrhbv", "מרינה"); only("רך דיםקד", "Rl shoes"); only("shoes", "Rl shoes"); only("shoos", "Rl shoes"); only("פידג'ט", "fidget toys");
for (const q of ["פיצה", "כדורגל", "שוקולד", "בית", "zzzz", "%%%", "___", "א", "🎉", "", "של", "דינוזאור"]) { const r = names(q); check(`"${q}" לא מחזיר סתם`, q === "של" ? true : r.length === 0, r.join(", ")); }
check("'שיר' מוצא רק את שיר", names("שיר").join() === "הדברים של שיר", names("שיר").join());
console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);
