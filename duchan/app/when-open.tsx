import { ACTIVATION_PRICE } from "@/lib/pricing";

/**
 * "מה קורה כשהדוכן נפתח" — שלושה צעדים, אותו נוסח בכל מקום:
 * במסך השיתוף כשהדוכן סגור, ובמסכים של "הדוכן פתוח".
 *
 * מרינה, 12.2026: "צריך להיות ברור שהדוכן סגור כרגע, וברגע שמעבירים את
 * התשלום אפשר לפתוח את הדוכן לשיתופים. וגם מה שקורה ברגע שהדוכן נפתח".
 */
export const WHEN_OPEN = [
  "שולחים את הלינק לחברים",
  "החברים בוחרים מוצרים ומזמינים",
  "ההזמנה מגיעה אליכם ל\"הזמנות\", ומשם מדברים בוואטסאפ",
] as const;

export function WhenOpenSteps({ title = "כשהדוכן פתוח:", className = "" }: { title?: string; className?: string }) {
  return (
    <div className={`text-right ${className}`} data-testid="when-open">
      <div className="text-[14px] font-bold mb-2">{title}</div>
      <ol className="flex flex-col gap-2.5">
        {WHEN_OPEN.map((t, i) => (
          <li key={i} className="flex items-start gap-2.5 text-[13.5px] leading-snug">
            <span className="w-6 h-6 shrink-0 grid place-items-center bg-[var(--sub)] text-[12px] font-bold" aria-hidden>
              {i + 1}
            </span>
            <span className="pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** המשפט שמסביר איך הדוכן נפתח. אחד, כדי שלא יהיו שני נוסחים. */
export const HOW_IT_OPENS = `משלמים ₪${ACTIVATION_PRICE} פעם אחת כדי לפתוח את הדוכן להזמנות. כשהכסף מגיע, אפשר לשתף אותו.`;
