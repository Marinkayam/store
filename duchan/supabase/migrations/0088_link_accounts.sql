-- 0088 — לחבר שני חשבונות של אותו ילד/ה לאחד.
--
-- מרינה, 26.12.2026: "איך הדוכנים ייקשרו אחד לשני אם אני נכנסת עם טלפון או עם
-- שם וסיסמה". מי שכבר יש להם דוכן עם טלפון, ופתחו עוד אחד עם שם וסיסמה, הם
-- שני חשבונות. כשמוסיפים לדוכן החדש את אותו מספר (מאומת בקוד), שואלים אם גם
-- הדוכן הוותיק שלהם, ואז הכול עובר לחשבון של המספר. שום דבר לא נמחק מהדוכנים.
create or replace function link_accounts(p_from uuid, p_to uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_from = p_to then return; end if;
  update stores set owner_id = p_to where owner_id = p_from;
  update store_push_subscriptions set user_id = p_to where user_id = p_from;
  update store_members m set user_id = p_to where m.user_id = p_from
    and not exists (select 1 from store_members x where x.store_id = m.store_id and x.user_id = p_to)
    and not exists (select 1 from stores s where s.id = m.store_id and s.owner_id = p_to);
  -- השם והסיסמה עוברים, אלא אם לחשבון של המספר כבר יש משלו
  if not exists (select 1 from login_names where user_id = p_to) then
    delete from account_pins where user_id = p_to;
    update account_pins set user_id = p_to where user_id = p_from;
    update login_names set user_id = p_to where user_id = p_from;
  else
    delete from login_names where user_id = p_from;
  end if;
end $$;
revoke all on function link_accounts(uuid, uuid) from public, anon, authenticated;
grant execute on function link_accounts(uuid, uuid) to service_role;
