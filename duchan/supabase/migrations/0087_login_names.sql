-- 0087 — נכנסים עם שם הדוכן וסיסמה, כמו בכל אתר.
--
-- מרינה, 26.12.2026: "עדיין אתה מסבך. איך כל האתרים עובדים". ההרשמה היא מסך
-- אחד: שם לדוכן וסיסמה. השם שנבחר בהרשמה הוא שם הכניסה, והוא נשאר גם אם
-- משנים אחר כך את השם שמוצג בדוכן. הסיסמה נשמרת מגובבת ב-account_pins.
--
-- תוספתית בלבד. שרת בלבד.
create table if not exists login_names (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  key        text not null unique,   -- אותיות וספרות בלבד, בלי רווחים (lib/login-name.ts)
  name       text not null,          -- כמו שנכתב, לתצוגה
  created_at timestamptz not null default now()
);
alter table login_names enable row level security;
revoke all on login_names from public, anon, authenticated;
grant all on login_names to service_role;
comment on table login_names is 'שם הכניסה של מי שנרשמו עם שם וסיסמה. שרת בלבד.';
