-- מילת הקוד של דוכן (12.2026): "פיל274" (בהתחלה "ינשוף תות 7"; קודים ישנים מוחלפים בשרת).
--
-- בטיקטוק לינק לא לחיץ, ולילדים אין לינק בביו. במקום להעתיק כתובת, אומרים
-- בסרטון "נכנסים ל-duchan.app וכותבים פיל274", ומשם מגיעים לדוכן.
--
-- טבלה נפרדת ולא עמודה ב-stores: את stores הדפדפן כותב, ומילת קוד היא מזהה
-- ציבורי שרק השרת מייצר, מרשימת מילים קבועה (לא שם, לא בית ספר).
create table if not exists store_codes (
  store_id   uuid primary key references stores(id) on delete cascade,
  code       text not null,                 -- לתצוגה: "ינשוף תות 7"
  key        text not null unique,          -- לחיפוש: אותיות בלי רווחים ובלי אותיות סופיות
  created_at timestamptz not null default now()
);
alter table store_codes enable row level security;
-- בלי policies: רק השרת (service role) קורא וכותב.
comment on table store_codes is 'מילת קוד לדוכן (מילה+מספר) כדי להגיע אליו מטיקטוק בלי לינק לחיץ. רק השרת כותב.';
