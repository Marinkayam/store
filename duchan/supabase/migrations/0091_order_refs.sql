-- 0091 — אותה הזמנה לא נכנסת פעמיים.
--
-- קונה שולח/ת הזמנה, השרת קולט אותה, והתשובה הולכת לאיבוד בדרך (מעלית,
-- קליטה חלשה). המסך אומר "לא נשלחה", שולחים שוב, והדוכן מקבל שתי הזמנות.
-- הדפדפן שולח עכשיו מזהה אקראי לכל הזמנה, והשרת זוכר כאן איזה מספר היא קיבלה.
-- אין כאן פרטים של הקונה, רק המזהה והמספר. שרת בלבד.
create table if not exists order_refs (
  ref          uuid primary key,
  store_id     uuid not null references stores(id) on delete cascade,
  order_number int,
  created_at   timestamptz not null default now()
);
alter table order_refs enable row level security;
revoke all on order_refs from public, anon, authenticated;
grant all on order_refs to service_role;
comment on table order_refs is 'מזהה אקראי מהדפדפן לכל שליחת הזמנה, כדי ששליחה חוזרת לא תיצור הזמנה שנייה (0091). שרת בלבד.';
