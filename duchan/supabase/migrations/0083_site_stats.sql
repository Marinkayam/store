/* ── מאיפה מגיעים לאתר עצמו (לא לדוכנים) ──
   מרינה, 12.2026: "איך אפשר לייצר מזה אנליטיקס". דפי השיווק והמדריכים:
   כמה נכנסו, מגוגל או מטיקטוק, וכמה מהם התחילו לבנות דוכן.

   רק מונים, כמו store_stats (0062): בלי IP, בלי מזהה, בלי עוגייה.
   page  — נתיב מרשימה סגורה (lib/site-pages.ts).
   kind  — visit (נכנסו לדף, פעם אחת ללשונית) · land (הדף הראשון בביקור) · build (הגיעו לבניית דוכן).
   מיגרציה שרק מוסיפה. */
create table if not exists site_stats (
  day    date not null,
  page   text not null,
  source text not null,
  kind   text not null check (kind in ('visit','land','build')),
  n      int  not null default 0,
  primary key (day, page, source, kind)
);
alter table site_stats enable row level security;
revoke all on site_stats from public, anon, authenticated;
grant all on site_stats to service_role;

create or replace function bump_site_stat(p_page text, p_source text, p_kind text)
returns void language sql security definer set search_path = public as $$
  insert into site_stats (day, page, source, kind, n)
  values ((now() at time zone 'Asia/Jerusalem')::date, p_page, p_source, p_kind, 1)
  on conflict (day, page, source, kind) do update set n = site_stats.n + 1
$$;
revoke all on function bump_site_stat(text, text, text) from public, anon, authenticated;
grant execute on function bump_site_stat(text, text, text) to service_role;
