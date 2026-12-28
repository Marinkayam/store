/**
 * 30 הציורים של "מה ילדים יכולים למכור?": ציור קטן לכל רעיון.
 * מרינה, 27.12.2026: "למה זה לא מאויר ויפה וכיפי?". המפתח הוא הטקסט של
 * הרעיון ב-lib/guides.ts, כדי שרעיון בלי ציור ייתפס בבדיקה (e2e-seo).
 */
const K = "#4A3B2F", P = "#F2C9CF", L = "#B89AC8", Y = "#E9C979", G = "#C9CFA4", B = "#CBDDE3", W = "#B9875A", C = "#FFFBF4", O = "#A8A46D", R = "#DB7B80";
const s = { stroke: K, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const line = { ...s, fill: "none" } as const;
const heart = (x: number, y: number, k = 1, fill = P) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M0 5 C-9 -2 -7 -10 -2 -9 Q0 -8.5 0 -6 Q0 -8.5 2 -9 C7 -10 9 -2 0 5 Z" fill={fill} {...s} strokeWidth={1.5 / k} />;
const star = (x: number, y: number, k = 1, fill = Y) => <path transform={`translate(${x} ${y}) scale(${k})`} d="M0 -10 L3 -3.4 L10 -3 L4.6 1.6 L6.3 8.6 L0 4.8 L-6.3 8.6 L-4.6 1.6 L-10 -3 L-3 -3.4 Z" fill={fill} {...s} strokeWidth={1.5 / k} />;
const face = (x: number, y: number) => <><circle cx={x - 5} cy={y} r="1.6" fill={K} /><circle cx={x + 5} cy={y} r="1.6" fill={K} /><path d={`M${x - 2.5} ${y + 3} q2.5 2.6 5 0`} {...line} strokeWidth="1.15" /></>;

export const ART: Record<string, React.ReactNode> = {
  "צמידי חרוזים": <>{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <circle key={i} cx={32 + 19 * Math.cos(a)} cy={32 + 17 * Math.sin(a)} r="5.6" fill={[P, B, Y, L][i % 4]} {...s} strokeWidth="1.15" />; })}</>,
  "מחזיקי מפתחות": <><circle cx="32" cy="16" r="9" {...line} strokeWidth="2.16" /><path d="M32 25 V33" {...line} strokeWidth="2.16" />{star(32, 45, 1.25)}</>,
  "שרשראות ועגילים": <><path d="M10 10 Q14 42 32 42 Q50 42 54 10" {...line} strokeDasharray="1 5" strokeWidth="2.88" />{heart(32, 50, 1.1)}</>,
  "ציורים ואיורים": <><rect x="8" y="12" width="48" height="40" fill={W} {...s} /><rect x="13" y="17" width="38" height="30" fill={B} {...s} strokeWidth="1.15" /><path d="M13 47 L26 33 L35 41 L42 35 L51 43 V47 Z" fill={O} {...s} strokeWidth="1.15" /><circle cx="42" cy="25" r="4.5" fill={Y} {...s} strokeWidth="1.15" /></>,
  "כרטיסי ברכה": <><path d="M10 16 L32 11 V53 L10 57 Z" fill="#E7DCEF" {...s} /><path d="M32 11 L54 16 V57 L32 53 Z" fill={C} {...s} />{heart(43, 36, 1)}</>,
  "סימניות לספרים": <><path d="M8 18 Q20 12 32 18 Q44 12 56 18 V50 Q44 44 32 50 Q20 44 8 50 Z" fill={C} {...s} /><path d="M32 18 V50" {...line} /><path d="M40 10 H50 V38 L45 33 L40 38 Z" fill={R} {...s} /></>,
  "גומיות וקשתות לשיער": <><path d="M30 32 L10 18 Q6 32 10 46 Z M34 32 L54 18 Q58 32 54 46 Z" fill={P} {...s} /><rect x="26" y="25" width="12" height="14" rx="4" fill={L} {...s} /></>,
  "נרות": <><path d="M32 8 Q40 18 32 24 Q24 18 32 8 Z" fill={Y} {...s} className="g-flicker" /><path d="M32 24 V29" {...line} /><rect x="22" y="29" width="20" height="25" rx="2" fill={L} {...s} /><path d="M22 36 q5 5 10 0 q5 -5 10 0" {...line} strokeWidth="1.15" /></>,
  "בובות קטנות סרוגות": <><circle cx="20" cy="16" r="6" fill={W} {...s} /><circle cx="44" cy="16" r="6" fill={W} {...s} /><circle cx="32" cy="25" r="15" fill="#D9A877" {...s} />{face(32, 24)}<path d="M20 40 Q32 34 44 40 L47 56 H17 Z" fill={P} {...s} /><path d="M26 46 l4 4 m0 -4 l-4 4 M35 46 l4 4 m0 -4 l-4 4" {...line} strokeWidth="1.08" /></>,
  "מדבקות שציירתם": <><path d="M32 9 A23 23 0 1 0 55 32 Q40 30 32 9 Z" fill={C} {...s} /><path d="M32 9 Q36 28 55 32 Q50 14 32 9 Z" fill={G} {...s} />{star(26, 37, 1)}</>,
  "סקווישים": <g className="g-squish"><path d="M32 58 C10 48 6 24 18 19 Q26 16 32 21 Q38 16 46 19 C58 24 54 48 32 58 Z" fill={R} {...s} /><path d="M20 18 q6 -9 12 -2 q6 -7 12 2 q-6 5 -12 2 q-6 3 -12 -2 z" fill="#A8A46D" {...s} />{face(32, 35)}<circle cx="19" cy="31" r="1.3" fill="#F7E6C0" /><circle cx="45" cy="31" r="1.3" fill="#F7E6C0" /><circle cx="32" cy="49" r="1.3" fill="#F7E6C0" /></g>,
  "ספרים וחוברות קומיקס": <><rect x="12" y="42" width="42" height="11" fill={L} {...s} /><rect x="9" y="30" width="40" height="12" fill={Y} {...s} /><rect x="14" y="19" width="38" height="11" fill={P} {...s} /><path d="M20 24.5 H34 M15 36 H27 M19 47.5 H36" {...line} strokeWidth="1.15" /></>,
  "משחקי קופסה שלמים": <><g transform="rotate(-10 24 38)"><rect x="10" y="24" width="28" height="28" rx="5" fill={C} {...s} />{[[17, 31], [31, 31], [24, 38], [17, 45], [31, 45]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" fill={K} />)}</g><path d="M48 20 a5.5 5.5 0 1 0 -.1 0 L43 40 H53 Z" fill={R} {...s} /></>,
  "קלפים לאיסוף": <><rect x="12" y="13" width="26" height="37" rx="3" fill={L} {...s} transform="rotate(-12 25 31)" /><rect x="26" y="14" width="26" height="37" rx="3" fill={C} {...s} transform="rotate(9 39 32)" />{star(39, 32, 1)}</>,
  "בובות ופאזלים": <path d="M12 20 H25 Q22 9 31 9 Q40 9 37 20 H50 V33 Q60 30 60 39 Q60 47 50 44 V56 H37 Q40 46 31 46 Q22 46 25 56 H12 V43 Q2 46 2 38 Q2 30 12 33 Z" transform="translate(2.6 1) scale(.94)" fill={B} {...s} />,
  "בגדים ותחפושות שקטנו": <><path d="M22 12 L8 21 L14 33 L20 30 V54 H44 V30 L50 33 L56 21 L42 12 Q32 21 22 12 Z" fill={G} {...s} />{heart(32, 38, .9)}</>,
  "עוגיות": <><circle cx="32" cy="32" r="22" fill="#DDB07C" {...s} />{[[24, 24], [38, 23], [32, 34], [22, 38], [42, 38], [33, 46]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.2" fill="#5B3A22" />)}</>,
  "חלה לשישי": <><ellipse cx="32" cy="38" rx="25" ry="14" fill="#C98B45" {...s} /><path d="M12 34 Q20 24 27 36 Q32 24 39 36 Q45 24 53 36" fill="#E3AE66" {...s} /><path d="M20 44 q6 -8 11 1 q6 -8 12 0" {...line} strokeWidth="1.22" />{[[22, 32], [33, 31], [44, 32]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.1" fill={C} />)}</>,
  "מאפינס": <><path d="M17 34 H47 L43 56 H21 Z" fill={L} {...s} /><path d="M25 35 L27 56 M39 35 L37 56 M32 35 V56" {...line} strokeWidth="1.08" /><path d="M13 34 Q10 24 19 22 Q22 10 33 12 Q44 10 46 22 Q54 25 51 34 Z" fill="#C98B45" {...s} /><circle cx="33" cy="10" r="4.5" fill={R} {...s} /></>,
  "שקיות פופקורן": <><path d="M16 26 H48 L44 57 H20 Z" fill={C} {...s} /><path d="M24 26 L25.5 57 H31 L30 26 Z M38 26 L37 57 H42.5 L46 26 Z" fill={R} />{[[20, 22], [29, 17], [38, 17], [45, 23], [33, 24]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6.2" fill="#FFF0C2" {...s} strokeWidth="1.22" />)}<path d="M16 26 L20 57 H44 L48 26" {...line} /></>,
  "לימונדה ביום חם": <><path d="M36 26 L44 6 L50 8" {...line} strokeWidth="2.16" /><path d="M16 20 H48 L43 57 H21 Z" fill="#F8EFD6" {...s} /><path d="M17.4 30 H46.6 L43 57 H21 Z" fill={Y} {...s} strokeWidth="1.15" /><circle cx="18" cy="20" r="9" fill="#F0D795" {...s} /><path d="M18 13 V27 M11 20 H25 M13 15 L23 25 M23 15 L13 25" {...line} strokeWidth="0.86" /></>,
  "משלוחי מנות לפורים": <><path d="M14 30 Q14 8 32 8 Q50 8 50 30" {...line} strokeWidth="2.16" /><circle cx="25" cy="27" r="7" fill={R} {...s} /><path d="M33 32 L42 16 L49 31 Z" fill="#DDB07C" {...s} /><path d="M9 31 H55 L49 56 H15 Z" fill={W} {...s} /><path d="M12 40 H52 M14 48 H50" {...line} strokeWidth="1.15" /></>,
  "קישוטים לסוכה": <>{[P, Y, B, G, L].map((c, i) => <ellipse key={c} cx={10 + i * 11} cy={18 + Math.sin((i / 4) * Math.PI) * 14} rx="7.5" ry="6" fill="none" stroke={c} strokeWidth="3.6" />)}{star(32, 50, 1)}</>,
  "סביבונים מקושטים לחנוכה": <g className="g-wiggle"><rect x="28.5" y="6" width="7" height="13" fill={W} {...s} /><path d="M14 19 H50 V38 L32 58 L14 38 Z" fill={L} {...s} /><text x="32" y="39" textAnchor="middle" fontSize="20" fontWeight="800" fill={C}>נ</text></g>,
  "ברכות לשנה החדשה": <><path d="M32 20 C20 12 9 20 11 35 C13 50 24 58 32 53 C40 58 51 50 53 35 C55 20 44 12 32 20 Z" fill={R} {...s} /><path d="M32 20 Q31 12 36 7" {...line} strokeWidth="2.16" /><path d="M36 13 Q45 6 50 12 Q43 18 36 13 Z" fill="#A8A46D" {...s} /></>,
  "חבילת מתנה ליום הולדת": <><rect x="11" y="28" width="42" height="28" fill={P} {...s} /><rect x="8" y="20" width="48" height="10" fill={L} {...s} /><path d="M28 20 H36 V56 H28 Z" fill={Y} {...s} /><path d="M32 20 Q18 20 20 11 Q26 5 32 20 Q38 5 44 11 Q46 20 32 20 Z" fill={Y} {...s} /></>,
  "מתנה לסוף שנה לגננת או למורה": <>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="32" cy="12" rx="6" ry="8" fill={P} {...s} strokeWidth="1.22" transform={`rotate(${a} 32 21)`} />)}<circle cx="32" cy="21" r="5.5" fill={Y} {...s} /><path d="M32 31 V42 M32 38 Q40 30 44 35 Q40 41 32 40" fill="#A8A46D" {...s} /><path d="M19 42 H45 L41 58 H23 Z" fill={W} {...s} /></>,
  "עטיפת מתנות": <><rect x="10" y="30" width="34" height="26" fill={B} {...s} /><path d="M27 30 V56 M10 42 H44" stroke={R} strokeWidth="3.6" /><rect x="10" y="30" width="34" height="26" {...line} /><path d="M36 26 L54 8 M40 10 L52 26" {...line} strokeWidth="2.16" /><circle cx="35" cy="28" r="4" fill={C} {...s} /><circle cx="54" cy="29" r="4" fill={C} {...s} /></>,
  "הזמנות מצוירות ליום הולדת": <><rect x="7" y="22" width="50" height="33" fill={C} {...s} /><path d="M7 22 L32 42 L57 22" fill="#E7DCEF" {...s} /><path d="M18 8 q7 -5 9 3 q0 7 -5 9 q-6 -4 -4 -12 z" fill={R} {...s} strokeWidth="1.22" /><path d="M39 6 q8 -3 9 5 q-1 7 -6 8 q-6 -5 -3 -13 z" fill={Y} {...s} strokeWidth="1.22" /></>,
  "שם מעוצב על דף או על תיק": <><path d="M21 22 Q21 8 32 8 Q43 8 43 22" {...line} strokeWidth="2.16" /><path d="M11 22 H53 L50 57 H14 Z" fill={G} {...s} /><text x="32" y="47" textAnchor="middle" fontSize="14" fontWeight="800" fill="#5B3E78">נועה</text></>,
};

export const hasIdeaArt = (name: string) => name in ART;
export default function IdeaArt({ name }: { name: string }) {
  return <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden data-art={hasIdeaArt(name) ? "1" : "0"}>{ART[name]}</svg>;
}
