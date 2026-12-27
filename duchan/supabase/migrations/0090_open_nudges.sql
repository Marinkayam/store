-- 0090 — למי כבר שלחנו "הדוכן מוכן, נשאר רק לפתוח".
--
-- מרינה, 27.12.2026: "תבנה את ההודעה לדוכנים שנעצרו לפני הפתיחה". היא שולחת
-- מהחמ"ל בוואטסאפ, אחד אחד. כאן נשמר מתי, כדי לא לשלוח פעמיים, ומי ביקשו
-- לא לקבל עוד. שרת בלבד.
create table if not exists open_nudges (
  store_id   uuid primary key references stores(id) on delete cascade,
  sent_at    timestamptz,
  times      int not null default 0,
  off_at     timestamptz,
  created_at timestamptz not null default now()
);
alter table open_nudges enable row level security;
revoke all on open_nudges from public, anon, authenticated;
grant all on open_nudges to service_role;
comment on table open_nudges is 'תזכורות לפתיחת הדוכן שנשלחו מהחמ"ל (0090). שרת בלבד.';
