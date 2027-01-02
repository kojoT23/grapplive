-- Run daily by the database owner: erases personal details once the 14 days are over.
-- Sales, orders and payments stay, without the person's details.
begin;
create temp table due on commit drop as
  select id from accounts where delete_after <= now() and frozen_at is null and phone not like 'deleted-%';
delete from sessions where account_id in (select id from due);
delete from shop_backups where account_id in (select id from due);
update support_messages set body = 'Removed' where from_staff is null
  and ticket_id in (select id from support_tickets where account_id in (select id from due));
update support_tickets set subject = 'Removed' where account_id in (select id from due);
update shop_customers set name = 'Removed', phone = null where account_id in (select id from due);
update online_orders set buyer_name = 'Removed', buyer_phone = '', address = ''
  where buyer_id in (select id from due) and status in ('delivered','cancelled');
update accounts set phone = 'deleted-' || id, password_hash = null where id in (select id from due);
insert into audit_events (actor_type, actor_id, action, target_type, target_id)
  select 'system', 'erase-deleted', 'account.erased', 'account', id::text from due;
commit;
