import type { Guide } from "@/lib/guides";
import { cardFile, spokenLength, videoOf } from "@/lib/guide-videos";

/** סרטון אחד בדף המדריכים: דוכן, והשם על השלט. השם והאורך מצוירים בתמונה, ולכן הם גם ב-alt. */
export default function VideoCard({ g, first }: { g: Guide; first?: boolean }) {
  const v = videoOf(g.slug)!;
  return (
    <a href={`/guides/${g.slug}`} className="fx-press block" data-testid="guide-video-link">
      <img src={cardFile(g.slug)} alt={`${g.h1} סרטון של ${spokenLength(v.seconds)}`} width={1280} height={720} className="w-full h-auto block" loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} />
    </a>
  );
}
