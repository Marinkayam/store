import type { Metadata } from "next";
import HomeStall from "@/app/home-stall";
import LegalLinks from "@/app/legal-links";
import { ACTIVATION_PRICE } from "@/lib/pricing";

/**
 * שאלות נפוצות — הדף שגוגל קורא כדי להבין מה זה דוכן.
 *
 * מרינה, 12.2026: "אני צריכה חשיפה בגוגל... שיופיע בחיפוש שילדים מחפשים".
 * כאן נמצאות התשובות לשאלות שילדים והורים באמת מקלידים: איך כותבים את
 * הכתובת, איך מגיעים לדוכן מטיקטוק, כמה זה עולה, האם זה בטוח. הטקסט כתוב
 * לאנשים, לא לגוגל: בלי רשימות מילים ובלי טקסט מוסתר. רשימת מילות החיפוש
 * המלאה נמצאת ב-social/seo/keywords.md.
 */
const P = ACTIVATION_PRICE;
const FAQ: { q: string; a: string }[] = [
  { q: "מה זה דוכן?", a: "דוכן (duchan) הוא חנות קטנה באינטרנט לילדים ולבני נוער. בונים את הדוכן מהטלפון, מעלים מוצרים עם תמונה ומחיר, ושולחים לחברים לינק. חברים מזמינים מהטלפון, וההזמנה מגיעה אליכם." },
  { q: "איך כותבים את הכתובת של דוכן?", a: "הכתובת היא duchan.app, באנגלית: d-u-c-h-a-n נקודה a-p-p. מקלידים אותה בשורת הכתובת של הדפדפן. אפשר גם לחפש בגוגל duchan או \"דוכן אפליקציה\"." },
  { q: "ראיתי דוכן בטיקטוק. איך מגיעים אליו?", a: "בטיקטוק אי אפשר ללחוץ על לינקים, אז לכל דוכן יש מילת קוד: מילה ומספר, למשל פיל274. נכנסים ל-duchan.app, כותבים את מילת הקוד בשדה \"ראיתם דוכן בטיקטוק?\", ומגיעים ישר לדוכן." },
  { q: "איך פותחים דוכן?", a: "נכנסים ל-duchan.app ולוחצים \"לפתוח דוכן\". בוחרים שם, צבעים ועיצוב, ומוסיפים מוצר ראשון עם תמונה. בסוף ההורים מאשרים, והדוכן נפתח להזמנות." },
  { q: "כמה זה עולה?", a: `לבנות את הדוכן ולהוסיף מוצרים זה בחינם. כדי לפתוח אותו להזמנות, ההורים משלמים ₪${P} פעם אחת, והסכום מועבר כתרומה. אין מנוי, אין חיוב חודשי, ואין עמלה על מכירות: כל הרווח נשאר אצל הילדים.` },
  { q: "צריך להוריד אפליקציה?", a: "לא. דוכן עובד מהדפדפן בטלפון, בלי הורדה מחנות אפליקציות. אפשר לשמור אותו למסך הבית, ואז הוא נפתח כמו אפליקציה." },
  { q: "מה אפשר למכור בדוכן?", a: "כמעט הכול: סקווישים, צמידים, ציורים, עוגיות, כרטיסי ברכה, קישוטים, ודברים במצב טוב שכבר לא צריך. אסור למכור דברים מסוכנים או מוגבלים בגיל." },
  { q: "איך מקבלים את הכסף?", a: "הקונים משלמים ישר לכם, בביט, בפייבוקס או במזומן כשמוסרים. דוכן לא נוגע בכסף. לרוב הביט או הפייבוקס הם של אחד ההורים." },
  { q: "איך יודעים שהגיעה הזמנה?", a: "ההזמנה מופיעה בלשונית \"הזמנות\" בדוכן, ואפשר לקבל התראה לטלפון. משם כותבים לקונה בוואטסאפ ומסכמים תשלום ומסירה." },
  { q: "זה בטוח לילדים?", a: "ההורים מאשרים לפני שהדוכן נפתח. מספר הטלפון והכתובת של הילדים לא מופיעים בדוכן, הדוכנים לא מופיעים בגוגל, ומהתמונות שמעלים נמחק המיקום שבו צולמו. לפני ההזמנה הראשונה מסכמים עם הילדים שלושה כללים: לא נפגשים לבד עם מי שהזמין, מוסרים רק אחרי שהכסף הגיע, ולא שולחים פרטים אישיים." },
  { q: "לאיזה גיל דוכן מתאים?", a: "לילדים ולבני נוער, באישור הורה. טיקטוק ואינסטגרם הם מגיל 13, ומתחת לגיל הזה ההורים יכולים לשתף מהחשבון שלהם." },
  { q: "מה הילדים לומדים מדוכן?", a: "חינוך פיננסי מהחיים: לקבוע מחיר, לחשב עלות ורווח, לנהל מלאי, לספר על המוצר ולתת שירות לקונים. הכסף אמיתי, וגם ההחלטות." },
  { q: "שכחתי איך נכנסים לדוכן שלי", a: "נכנסים ל-duchan.app ולוחצים \"כבר פתחתם דוכן? כניסה\". מקלידים את מספר הטלפון ומקבלים קוד בסמס. אין סיסמה לזכור." },
];

export const metadata: Metadata = {
  title: "שאלות נפוצות על דוכן (duchan.app) · חנות קטנה לילדים",
  description:
    "מה זה דוכן, איך כותבים duchan.app, איך מגיעים לדוכן מטיקטוק, כמה זה עולה, מה אפשר למכור והאם זה בטוח. כל התשובות לילדים ולהורים.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "he",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <main className="min-h-screen bg-[var(--canvas)] flex flex-col" data-testid="faq">
      <div className="w-full max-w-md mx-auto px-gutter pt-8 flex flex-col gap-5">
        <a href="/" className="self-center w-[200px] block" aria-label="לדף הבית של דוכן">
          <HomeStall name="דוכן" className="w-full block" />
        </a>
        <h1 className="text-[26px] font-black leading-tight text-center">שאלות נפוצות על דוכן</h1>
        <p className="text-[14.5px] text-[var(--muted)] text-center leading-relaxed -mt-2">
          <span dir="ltr">duchan.app</span>: חנות קטנה באינטרנט לילדים ולבני נוער
        </p>
        <div className="flex flex-col">
          {FAQ.map((f, i) => (
            <section key={i} className="border-t border-[var(--line)] py-4" data-testid="faq-item">
              <h2 className="text-[16.5px] font-bold leading-snug">{f.q}</h2>
              <p className="text-[14.5px] leading-relaxed mt-1.5 text-[var(--ink)] opacity-85">{f.a}</p>
            </section>
          ))}
        </div>
        <a href="/" className="btn btn-primary w-full" data-testid="faq-start">לפתוח דוכן ←</a>
        <div className="flex justify-center gap-4 text-[13.5px]">
          <a href="/what" className="underline">מה זה דוכן?</a>
          <a href="/story" className="underline">להורים</a>
          <a href="/find" className="underline">מחפשים דוכן?</a>
        </div>
      </div>
      <LegalLinks />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </main>
  );
}
