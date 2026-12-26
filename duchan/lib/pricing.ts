/**
 * מודל התשלום של דוכן: תשלום אחד, בהפעלה.
 * בונים בחינם, משלמים רק כשרוצים לפרסם ולשתף את הלינק.
 *
 * אנחנו לא סולקים כסף ולא שומרים פרטי אשראי: התשלום עובר בביט/פייבוקס
 * ישירות למנהלת, והיא מאשרת את החנות ידנית. זו החלטה מכוונת —
 * סליקה מקטינים בילדים היא עולם רגולטורי שלם, וכאן אין בו צורך.
 */

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
};

/** המחיר המלא. זה מה שיהיה אחרי ההשקה. */
export const FULL_PRICE = num(process.env.NEXT_PUBLIC_ACTIVATION_PRICE, 200);

/**
 * מחיר השקה, עם תאריך סיום.
 *
 * התאריך הוא מקור אמת אחד: המחיר, השורה שמופיעה על המסכים והחישוב של
 * ההחזר כולם נגזרים ממנו. כשהוא עובר, הכל חוזר למחיר המלא לבד — בלי
 * שאף אחד יצטרך לזכור לשנות משהו, ובלי מבצע שנשאר תלוי באוויר חודשיים.
 *
 * השוואה בזמן שרת ובזמן לקוח יכולה ליפול על אזור זמן; לכן הגבול הוא סוף
 * היום בישראל, מפורש.
 */
export const LAUNCH_PRICE = num(process.env.NEXT_PUBLIC_LAUNCH_PRICE, 50);
export const LAUNCH_UNTIL = new Date(
  process.env.NEXT_PUBLIC_LAUNCH_UNTIL ?? "2026-07-30T20:59:59Z"
);

export function launchActive(now: Date = new Date()): boolean {
  return LAUNCH_PRICE < FULL_PRICE && now.getTime() <= LAUNCH_UNTIL.getTime();
}

/** "30.7.2026" — לתצוגה */
export const LAUNCH_UNTIL_LABEL = LAUNCH_UNTIL.toLocaleDateString("he-IL", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "Asia/Jerusalem",
});

/**
 * מבצע חד-פעמי — החלטת מרינה, 3.10.2026: "רק ₪20 לפתוח חנות".
 *
 * קבוע בקוד ולא במשתנה סביבה בכוונה: משתנה ב-Vercel שנשכח מהשקה קודמת
 * לא יכול לדרוס אותו בשקט. בלי תאריך סיום — המבצע נגמר כשמחליטים, וזה
 * שינוי של שורה אחת: PROMO_PRICE = 0 מחזיר הכל למחיר הרגיל.
 */
export const PROMO_PRICE: number = 20;
export const PROMO_ACTIVE = PROMO_PRICE > 0 && PROMO_PRICE < FULL_PRICE;

/**
 * המחיר שגובים בפועל.
 *
 * מחושב פעם אחת בטעינת המודול ולא בכל קריאה: כך אותו מספר מוצג במסך,
 * נכנס להודעה להורה ונרשם בחמ"ל, ואין מצב שהמחיר משתנה באמצע התהליך.
 */
export const ACTIVATION_PRICE = PROMO_ACTIVE ? PROMO_PRICE : launchActive() ? LAUNCH_PRICE : FULL_PRICE;
/**
 * האם להציג את המחיר כ"מבצע" (תווית, מחיר מלא חתוך, קונפטי).
 * מרינה, 26.11.2026: "בלי מבצע חד פעמי ולציין שהכסף עובר כתרומה". ה-₪20
 * הוא המחיר, לא הנחה: מציגים מחיר אחד, ולידו שהכסף הולך לתרומה (DONATION_NOTE).
 * המחיר עצמו (ACTIVATION_PRICE) לא משתנה.
 */
export const IS_LAUNCH = false;

/**
 * שם ההנחה, לכל המסכים: "מבצע חד-פעמי" או "מחיר השקה · עד 30.7.2026".
 * מקום אחד, כדי שלא יהיה מסך שעוד כתוב בו מחיר השקה שנגמר.
 */
export const DEAL_LABEL = PROMO_ACTIVE ? "מבצע חד-פעמי" : `מחיר השקה · עד ${LAUNCH_UNTIL_LABEL}`;

/**
 * לינק התשלום האישי של מרינה בביט ("ביט מי"). חולץ מקוד ה-QR שביט נותן,
 * כי QR אי אפשר לסרוק מתוך אותו טלפון (מרינה, 11.2026). הלינק לא קובע
 * סכום: ביט נפתח על העברה למרינה, ומקלידים את הסכום. אם המשתנה ריק — מציגים
 * את המספר לביט ידני.
 */
const PAY_BIT_ME_URL =
  process.env.NEXT_PUBLIC_PAY_BIT_URL || "https://www.bitpay.co.il/app/me/DBBB417F-9257-B2BF-4E31-4F9C93FDF7ECAB91";

/**
 * בקשת תשלום בביט עם סכום קבוע: "תמיכה בספורט", ₪20, בתוקף עד 16.12.2027
 * (מרינה, 17.12.2026). עדיפה על "ביט מי": ביט נפתח כשהסכום כבר בפנים, וההורה
 * רק מאשר. בלי הקלדת סכום, אין "שילמתי 2 במקום 20".
 *
 * קבועה בקוד ולא במשתנה סביבה, מאותה סיבה כמו TEAM_FUND: משתנה ישן ב-Vercel
 * לא יכול לדרוס אותה בשקט. אחרי התאריך, או אם המחיר כבר לא ₪20, חוזרים
 * לביט מי (מקלידים סכום). ביט מציג למשלם את השם "מרינה רודינסקי" ומזהיר
 * "לוודא שאתם מכירים את מי ששלח", ולכן המסכים אומרים מראש של מי הבקשה.
 */
export const BIT_REQUEST = {
  url: "https://www.bitpay.co.il/app/share-info?i=4ezS9Hhw&j=true",
  amount: 20,
  until: "2027-12-16T23:59:59+02:00",
  requester: "מרינה רודינסקי",
} as const;
/** האם הלינק לביט כבר כולל את הסכום (בקשת תשלום בתוקף, במחיר הנכון) */
export const PAY_BIT_FIXED =
  ACTIVATION_PRICE === BIT_REQUEST.amount && Date.now() < new Date(BIT_REQUEST.until).getTime();
export const PAY_BIT_URL = PAY_BIT_FIXED ? BIT_REQUEST.url : PAY_BIT_ME_URL;
/**
 * קבוצת התשלום בפייבוקס. השימוש בפייבוקס חינם, ולכן זו הדרך המומלצת —
 * נכנסים לקבוצה "הקמת דוכן" ומשלמים שם.
 */
const PAYBOX_STALL_GROUP_URL =
  process.env.NEXT_PUBLIC_PAY_PAYBOX_URL ?? "https://links.payboxapp.com/4dGOrULw84b";

/**
 * לאן הולכים דמי הפתיחה. החלטת מרינה, 22.11.2026: כל ה-₪20 של פתיחת דוכן
 * עוברים למשלחת של נבחרת הפועל עירוני יבנה, אדרנלין, שנוסעת לתחרות בפורטוגל.
 *
 * כמו ב"מילה": משלמים בקבוצת הפייבוקס של המשלחת, מחוץ לאפליקציה, והכסף מגיע
 * אליה ישר. ביט נשאר כדרך שנייה: הוא מגיע למרינה, והיא מעבירה למשלחת.
 *
 * קבוע בקוד ולא במשתנה סביבה, מאותה סיבה כמו PROMO_PRICE: משתנה שנשכח
 * ב-Vercel לא יכול לשלוח תשלומים לקבוצה הישנה בשקט. active: false מחזיר את
 * הכול לקבוצת "הקמת דוכן".
 *
 * הניסוח "תרומה" הוא החלטת מרינה (22.11.2026). מפעילת השירות אינה מוסד
 * ציבורי לעניין תרומות ואינה מפיקה קבלה לצורכי מס, וזה כתוב בתקנון (6.2א).
 * הסעיף מחכה למעבר של עורך הדין.
 */
export const TEAM_FUND = {
  active: true,
  team: "נבחרת האקרובטיקה של הפועל עירוני יבנה, אדרנלין",
  short: "המשלחת של נבחרת אדרנלין",
  payboxGroup: "נסיעה לפורטוגל נבחרת לאומית",
  payboxUrl: "https://links.payboxapp.com/1UMNyxiuX7b",
} as const;

export const PAY_PAYBOX_URL = TEAM_FUND.active ? TEAM_FUND.payboxUrl : PAYBOX_STALL_GROUP_URL;
/** שם הקבוצה כמו שהוא מופיע בפייבוקס */
export const PAY_PAYBOX_GROUP = TEAM_FUND.active ? TEAM_FUND.payboxGroup : "הקמת דוכן";
/** משפט אחד על היעד של הכסף, לכל המסכים. ריק כשאין משלחת. */
/** חצי משפט לצד המחיר: "וכל הכסף עובר כתרומה". ריק כשאין משלחת. */
export const DONATION_NOTE = TEAM_FUND.active ? "וכל הכסף עובר כתרומה" : "";
export const FUND_LINE = TEAM_FUND.active
  ? `כל ה-₪${ACTIVATION_PRICE} הם תרומה למשלחת של ${TEAM_FUND.team}, שנוסעת לתחרות בפורטוגל.`
  : "";
/**
 * המספר שאליו שולחים ביט, ושבו פותחים וואטסאפ עם המנהלת. E.164 בלי +.
 * ברירת המחדל היא מספר המכירות, כדי שמסך התשלום לא יישאר בלי דרך לשלם
 * כשמשתנה הסביבה לא מוגדר.
 */
export const OWNER_WHATSAPP =
  process.env.NEXT_PUBLIC_OWNER_WHATSAPP ?? process.env.NEXT_PUBLIC_SALES_WHATSAPP ?? "972545888471";

export const PAYMENT_METHODS = ["bit", "paybox", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const METHOD_LABEL: Record<string, string> = {
  bit: "ביט",
  paybox: "פייבוקס",
  other: "אחר",
  gift: "מתנה",
};

/**
 * מה נכלל במחיר. מקור אמת יחיד — גם לדף המחיר וגם למסך ההפעלה.
 *
 * הכל בגוף שני, אלייך. שני המסכים האלה מוצגים לילדה עצמה, ולכן טקסט
 * שמדבר על הילד/ה בגוף שלישי קורא כאילו מישהו מדבר מעליהם.
 *
 * מרינה: "שיהיה שם את כל הדברים המגניבים שעשינו". מחולק לארבע קבוצות,
 * עם אייקונים מהשפה של הדוכן (app/icons.tsx) ולא אימוג'ים. כל שורה כאן
 * היא משהו שקיים באפליקציה עכשיו — לא הבטחה.
 */
export type Get = { icon: import("@/app/icons").IconName; title: string; body: string };
export const GET_GROUPS: { key: string; title: string; tone: string; items: Get[] }[] = [
  {
    key: "stall",
    title: "הדוכן שלכם",
    tone: "var(--lavender)",
    items: [
      { icon: "stall", title: "דוכן אמיתי עם לינק משלכם", body: "שם, תמונה ועיצוב משלכם. לא מופיע בגוגל. מגיעים עם הלינק, מילת הקוד או חיפוש השם ב-duchan.app." },
      { icon: "palette", title: "עיצובים, רקעים וסגנונות", body: "בוחרים צבעים, רקע וסגנון, והדוכן משתנה מיד. אפשר להחליף מתי שרוצים." },
      { icon: "camera", title: "מוצרים עם תמונה וסרטון", body: "מצלמים מהטלפון והתמונה מסתדרת לבד. אפשר גם סרטון קצר לכל מוצר." },
      { icon: "sparkle", title: "עוזרת כתיבה", body: "מצלמים מוצר ומקבלים הצעה לתיאור. עורכים איך שרוצים, זה הטקסט שלכם." },
      { icon: "box", title: "קטגוריות ומלאי", body: "מסדרים מוצרים לפי סוג, ורואים מה נשאר. כשמשהו נגמר הוא מסומן \"אזל\" לבד." },
    ],
  },
  {
    key: "sell",
    title: "למכור כמו עסק",
    tone: "#E3C26F",
    items: [
      { icon: "basket", title: "סל והזמנות בוואטסאפ", body: "קונים בוחרים ולוחצים, ונפתח וואטסאפ עם ההזמנה כבר כתובה." },
      { icon: "coins", title: "תשלום בביט או בפייבוקס", body: "הקונים משלמים ישירות לכם. אנחנו לא נוגעים בכסף ולא לוקחים עמלה." },
      { icon: "gift", title: "קופונים והנחות", body: "קוד הנחה לחברים, מבצע לחג. רואים כמה פעמים השתמשו בו." },
      { icon: "hourglass", title: "דרופים", body: "מוצר חדש שנפתח בשעה שבוחרים. כולם מחכים, ואז: עכשיו!" },
      { icon: "bag", title: "שקית הפתעה", body: "מוכרים משהו בלי לגלות מה בפנים. הקונים אוהבים הפתעות." },
    ],
  },
  {
    key: "fun",
    title: "המשחק של הדוכן: כיף ולומדים",
    tone: "var(--olive)",
    items: [
      { icon: "coin", title: "מטבעות, אותות ורמות", body: "כל צעד בדוכן שווה מטבעות, והדוכן גדל: מעגלה קטנה ועד כוכב השוק." },
      { icon: "star", title: "חידות כסף שלא לומדים בבית ספר", body: "מעל 100 חידות על מחיר, הנחה, רווח וצרכנות. כוכב על כל תשובה נכונה." },
      { icon: "check", title: "משימות שבועיות", body: "משימה חדשה כל שבוע, וכרטיסייה שמתמלאת על כל שבוע פעיל." },
      { icon: "plant", title: "חנות קישוטים", body: "קונים במטבעות פרחים, שלט \"פתוח\", סוכך זהב וחתול של הדוכן." },
      { icon: "moon", title: "יום ולילה", body: "בלילה הדוכן נדלק: ירח, כוכבים ונורות." },
    ],
  },
  {
    key: "together",
    title: "ביחד עם חברים",
    tone: "var(--blush)",
    items: [
      { icon: "heart", title: "דוכן משותף", body: "פותחים דוכן עם חברים: אחד מנהל, והשותפים עוזרים." },
      { icon: "megaphone", title: "הודעות מוכנות לשיתוף", body: "טקסטים לסטטוס ולסטורי ורעיונות לסרטון בטיקטוק. מעתיקים ומפרסמים." },
      { icon: "phone", title: "אפליקציה במסך הבית", body: "מוסיפים את הדוכן למסך הבית של הטלפון, ונכנסים בלחיצה." },
      { icon: "infinity", title: "לתמיד", body: "תשלום אחד. בלי מנוי חודשי, בלי עמלה על מכירות, בלי הפתעות." },
    ],
  },
];
/** רשימה שטוחה — למסך ההפעלה, שמראה רק את הראשונים */
export const GETS: Get[] = GET_GROUPS.flatMap((g) => g.items);

/** מה ההורה קונה באמת. זה מה שמצדיק את המחיר בשיחה בבית. */
export const LEARNS = [
  { skill: "תמחור", what: "כמה לבקש כדי שגם יימכר וגם ישתלם" },
  { skill: "ניהול מלאי", what: "מה יש, מה נגמר, מתי להזמין עוד" },
  { skill: "שיווק", what: "שאף אחד לא קונה משהו שהוא לא ראה" },
  { skill: "שירות לקוחות", what: "לענות, לעמוד במילה, לסגור מסירה" },
  { skill: "חשבון של כסף אמיתי", what: "הכנסה, רווח, כמה נשאר בפועל" },
  { skill: "התמדה", what: "שהמכירה השנייה קשה יותר מהראשונה" },
];

/**
 * ההחזר — הטיעון החזק ביותר, ולכן הוא מחושב ולא כתוב ביד.
 * המחשבון בדף המחיר מתחיל מהדוגמאות האלה (מרינה: "תוריד את חולצות שקטנו").
 */
export const PAYBACK_EXAMPLES = [
  { what: "סקוויש", icon: "heart", unit: 15 },
  { what: "צמיד", icon: "gem", unit: 12 },
  { what: "ציור", icon: "palette", unit: 25 },
] as const;
