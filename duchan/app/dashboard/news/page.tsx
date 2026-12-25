import UpdateCard from "../update-card";
import { UPDATES } from "@/lib/updates";

/** כל השינויים במקום אחד, למי שדילגו על החלון או רוצים להיזכר */
export default function NewsPage() {
  return (
    <div className="pb-10" data-testid="news-page">
      <header className="sticky top-0 z-30 h-[54px] flex items-center gap-2 px-gutter bg-[var(--canvas)] border-b border-[var(--line)]">
        <a href="/dashboard/settings" aria-label="חזרה להדוכן שלי" className="w-11 h-11 -ms-3 flex items-center justify-center text-[20px]">→</a>
        <h1 className="text-[17px] font-bold">מה חדש בדוכן</h1>
      </header>
      <ul className="px-gutter">
        {UPDATES.map((u) => (
          <li key={u.id} className="py-6 border-b border-[var(--line)] last:border-b-0">
            <p className="text-[12.5px] text-[var(--muted)] mb-2">{new Date(u.at).toLocaleDateString("he-IL", { day: "numeric", month: "long", timeZone: "Asia/Jerusalem" })}</p>
            <UpdateCard u={u} />
            <a href={u.href} className="block text-center text-[14px] underline mt-3 min-h-11 leading-[44px]">להראות לי איפה</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
