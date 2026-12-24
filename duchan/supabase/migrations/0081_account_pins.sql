-- 0081 — קוד סודי בן 4 ספרות, לכניסה בלי סמס.
--
-- מרינה, 12.2026: יש ילדים שלא מקבלים סמס (חסימה, מספר בלי הודעות, הורה
-- בחו"ל), וכל כניסה מחדש דרשה קישור מהחמ"ל. אחרי כניסה אחת בוחרים קוד סודי,
-- ומהפעם הבאה נכנסים עם המספר והקוד.
--
-- 4 ספרות הן 10,000 אפשרויות, ולכן ההגנה היא בספירה: 5 טעויות נועלות לשעה,
-- ו-10 טעויות בלי כניסה מוצלחת מכבות את הקוד עד כניסה בסמס או בקישור.
-- הספירה אטומית (pin_attempt) ונעשית לפני הבדיקה.
--
-- additive בלבד: טבלה ופונקציות חדשות.
create table if not exists account_pins (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  salt         text not null,
  hash         text not null,
  fails        int not null default 0,        -- טעויות מאז הנעילה האחרונה
  fails_total  int not null default 0,        -- טעויות מאז הכניסה המוצלחת האחרונה
  locked_until timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table account_pins enable row level security;
revoke all on account_pins from public, anon, authenticated;
grant all on account_pins to service_role;
comment on table account_pins is 'קוד סודי לכניסה בלי סמס. מגובב, שרת בלבד.';

-- תופסת ניסיון אחד. מחזירה את הגיבוב רק אם מותר לנסות; הניסיון נספר כטעות
-- מראש, וכניסה מוצלחת מאפסת (pin_ok).
create or replace function pin_attempt(p_user uuid)
returns table (state text, salt text, hash text, tries_left int)
language plpgsql security definer set search_path = public as $$
declare r account_pins%rowtype;
begin
  select * into r from account_pins a where a.user_id = p_user for update;
  if not found then
    return query select 'none'::text, null::text, null::text, 0; return;
  end if;
  if r.fails_total >= 10 then
    return query select 'off'::text, null::text, null::text, 0; return;
  end if;
  if r.locked_until is not null and r.locked_until > now() then
    return query select 'locked'::text, null::text, null::text, 0; return;
  end if;
  update account_pins a set
    fails        = case when r.fails + 1 >= 5 then 0 else r.fails + 1 end,
    fails_total  = r.fails_total + 1,
    locked_until = case when r.fails + 1 >= 5 then now() + interval '1 hour' else null end
  where a.user_id = p_user;
  return query select 'try'::text, r.salt, r.hash, 5 - (r.fails + 1);
end $$;

create or replace function pin_ok(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update account_pins set fails = 0, fails_total = 0, locked_until = null where user_id = p_user;
$$;

revoke all on function pin_attempt(uuid) from public, anon, authenticated;
revoke all on function pin_ok(uuid) from public, anon, authenticated;
grant execute on function pin_attempt(uuid) to service_role;
grant execute on function pin_ok(uuid) to service_role;
