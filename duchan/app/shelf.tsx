import { formatPrice } from "@/lib/money";
import Icon from "@/app/icons";

/**
 * המדף: שלושה מקומות, ומה שכבר עליו.
 *
 * 27.12.2026, מהנתונים: מי שהוסיפו מוצר אחד או שניים סימנו תשלום ב-11%
 * מהמקרים, ועם שלושה ומעלה ב-50%. לכן אחרי המוצר הראשון לא קופצים ישר
 * ל"פותחים את הדוכן", אלא רואים מדף עם מקומות ריקים שאפשר למלא בלחיצה.
 * בלי חובה: תמיד יש דרך להמשיך.
 */
export const SHELF_SIZE = 3;
export type ShelfItem = { src: string | null; price: number };

export default function Shelf({ items, onPick, href, className = "" }: {
  items: ShelfItem[];
  /** לוחצים על מקום ריק ובוחרים תמונה */
  onPick?: (f: File) => void;
  /** או: לוחצים על מקום ריק ועוברים למסך אחר */
  href?: string;
  className?: string;
}) {
  const slot = "relative w-full aspect-square grid place-items-center border-2 border-dashed border-[#B39BD0] bg-white/60 text-[var(--lavender-deep)] cursor-pointer";
  const plus = <><Icon name="camera" size={26} /><span className="absolute top-1 left-2 text-[20px] font-bold leading-none" aria-hidden>+</span></>;
  return (
    <div className={className} data-testid="shelf" data-count={Math.min(items.length, SHELF_SIZE)}>
      <ul className="grid grid-cols-3 gap-3 px-3 items-end">
        {Array.from({ length: SHELF_SIZE }, (_, i) => {
          const it = items[i];
          if (it)
            return (
              <li key={i} className="what-pop" data-testid="shelf-item">
                <span className="block w-full aspect-square overflow-hidden bg-[#EFE8F5]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {it.src ? <img src={it.src} alt={`מוצר ${i + 1}`} className="w-full h-full object-cover" /> : <span className="w-full h-full grid place-items-center"><Icon name="gift" size={34} /></span>}
                </span>
              </li>
            );
          const label = `להוסיף מוצר ${i + 1}`;
          return (
            <li key={i} data-testid="shelf-empty">
              {onPick ? (
                <label className={slot}>
                  <input type="file" accept="image/*" aria-label={label} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
                  {plus}
                </label>
              ) : (
                <a href={href} aria-label={label} className={slot}>{plus}</a>
              )}
            </li>
          );
        })}
      </ul>
      {/* קרש העץ, ותגי המחיר תלויים עליו */}
      <div className="relative h-[14px] bg-[#B07D52] border-2 border-[#3B3A36]" aria-hidden />
      <div className="grid grid-cols-3 gap-3 px-3 h-[24px]">
        {Array.from({ length: SHELF_SIZE }, (_, i) => (
          <span key={i} className="flex justify-center">
            {items[i] && (
              <span className="-mt-[5px] relative bg-white border-[1.5px] border-[#3B3A36] px-2 text-[12.5px] font-bold leading-[20px] h-[23px]">
                {items[i].price > 0 ? `₪${formatPrice(items[i].price)}` : "חינם"}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
