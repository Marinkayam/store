-- 0082 — איסוף עצמי שאפשר להדליק ולכבות, כמו משלוח.
--
-- לקוחה, 12.2026: "אי אפשר לשנות איסוף עצמי או משלוח, אני רוצה שזה יהיה רק
-- משלוח". מרינה: "תשאיר גם אופציה שיהיה איסוף עצמי ומאיפה, ואפשרות להפעיל
-- את זה כמו משלוח".
--
-- pickup:      null או true = יש איסוף (כל הדוכנים הקיימים). false = אין.
--              דוכן בלי משלוח ובלי איסוף נחשב כדוכן עם איסוף.
-- pickup_note: איפה אוספים. מקום ציבורי, לא כתובת: אין לדוכן שדה כתובת
--              (CLAUDE.md, סעיף 9), ולכן אילוץ בלי ספרות — לא מספר בית ולא
--              טלפון. לא יוצא בדף הציבורי; הקונה מקבל אותו אחרי ההזמנה.
--
-- תוספתית בלבד: שתי עמודות nullable, ואותה guard_store_member_update של 0076
-- עם שני השדות ברשימה של השותפים.

alter table stores add column if not exists pickup boolean;
alter table stores add column if not exists pickup_note text;
alter table stores drop constraint if exists stores_pickup_note_place;
alter table stores add constraint stores_pickup_note_place
  check (pickup_note is null or (char_length(pickup_note) <= 80 and pickup_note !~ '[0-9]'));
comment on column stores.pickup is 'איסוף עצמי. null/true = יש, false = רק משלוח (0082)';
comment on column stores.pickup_note is 'איפה אוספים: מקום ציבורי בלי מספרים. מוצג לקונה רק אחרי ההזמנה, לא בדף הציבורי (0082)';

create or replace function guard_store_member_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  allowed text[] := array[
    'display_name','emoji','tagline','theme','cover_key','cover_preset','avatar_key',
    'about','city','city_id','ships','shipping_note','shipping_price','order_intro','order_outro',
    'promo_on','promo_title','promo_text','categories','look','bg_pattern','bg_key',
    'category_layout','category_size','category_meta','featured_title','show_sold_out','status',
    'away','away_until','pickup','pickup_note'
  ];
begin
  -- השרת (service role) — אין auth.uid()
  if auth.uid() is null then
    return new;
  end if;

  -- הבעלות וההעברה לא משתנות מהדפדפן לעולם — גם לא של ראש הדוכן.
  -- רק /api/team (שרת) מעביר ראשות.
  if new.owner_id is distinct from old.owner_id
     or new.transfer_to is distinct from old.transfer_to
     or new.transfer_requested_at is distinct from old.transfer_requested_at then
    raise exception 'not_allowed: ownership';
  end if;

  -- "חסום" נקבע רק מהחמ"ל. פתוח ↔ הפסקה — כן.
  if new.status is distinct from old.status
     and (old.status = 'blocked' or new.status = 'blocked') then
    raise exception 'not_allowed: blocked';
  end if;

  if old.owner_id = auth.uid() then
    return new;            -- ראש הדוכן
  end if;

  -- שותף: כל שינוי מחוץ לרשימה המותרת נדחה
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'not_allowed: partner';
  end if;
  return new;
end $$;
