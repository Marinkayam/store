-- 0089 — מבצעי השבוע.
--
-- מרינה, 12.2026: "אפשרות להוסיף לדוכן מבצעי השבוע, ולהפעיל או לכבות את זה,
-- ולהוסיף מוצרים תחת הקטגוריה הזו, שיהיה נוח וקל".
--
-- stores.week_on      — החלק מופיע בדוכן? null = עוד לא נגעו, false = כיבו
-- products.in_week    — המוצר ברשימה של מבצעי השבוע
-- products.week_deal  — המבצע שלו לשבוע (אותה צורה כמו products.deal, 0064).
--                       חל רק כש-week_on דלוק: מכבים, והמחיר הרגיל חוזר לבד.
-- רק מוסיפה. הרשימה של השותפים מתעדכנת ב-week_on.

alter table stores add column if not exists week_on boolean;
alter table products add column if not exists in_week boolean;
alter table products add column if not exists week_deal jsonb;
comment on column stores.week_on is 'מבצעי השבוע מופיעים בדוכן (0089)';
comment on column products.in_week is 'ברשימה של מבצעי השבוע (0089)';
comment on column products.week_deal is 'מבצע לשבוע, חל רק כש-stores.week_on דלוק (0089)';

create or replace function guard_store_member_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  allowed text[] := array[
    'display_name','emoji','tagline','theme','cover_key','cover_preset','avatar_key',
    'about','city','city_id','ships','shipping_note','shipping_price','order_intro','order_outro',
    'promo_on','promo_title','promo_text','categories','look','bg_pattern','bg_key',
    'category_layout','category_size','category_meta','featured_title','show_sold_out','status',
    'away','away_until','pickup','pickup_note','week_on'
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
