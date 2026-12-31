-- Phase 8-17: customer service cancels or corrects a live order. Nothing is deleted.
alter table online_order_events alter column by_account drop not null,
  add column by_staff uuid references staff_accounts(id);
alter table online_orders add column staff_changed_at timestamptz;

create function staff_has_role(staff uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_accounts where id = staff and disabled_at is null and role = any(roles))
$$;

create function staff_cancel_order(buyer uuid, ord text, staff uuid, why text) returns boolean
language plpgsql security definer set search_path = public as $$
declare was text;
begin
  if coalesce(length(trim(why)), 0) < 5 then raise exception 'give a reason'; end if;
  select status into was from online_orders where buyer_id = buyer and id = ord for update;
  if was is null or was = 'cancelled' then return false; end if;
  -- A delivered order means money changed hands: fewer people may cancel it.
  if not staff_has_role(staff, case when was = 'delivered' then array['support_lead','admin']
       else array['support_lead','admin'] end) then
    raise exception 'this staff member may not cancel this order';
  end if;
  update online_orders set status = 'cancelled', staff_changed_at = now() where buyer_id = buyer and id = ord;
  insert into online_order_events (buyer_id, order_id, status, by_staff) values (buyer, ord, 'cancelled', staff)
    on conflict do nothing;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, before, after, reason)
    values ('staff', staff::text, 'order.cancel', 'order', buyer || '/' || ord,
            jsonb_build_object('status', was), jsonb_build_object('status', 'cancelled'), why);
  return true;
end $$;

-- Who receives it and where, while the order is still open. Price and quantity never change.
create function staff_correct_delivery(buyer uuid, ord text, staff uuid, new_name text, new_address text, why text)
returns boolean language plpgsql security definer set search_path = public as $$
declare o online_orders;
begin
  if coalesce(length(trim(why)), 0) < 5 then raise exception 'give a reason'; end if;
  if not staff_has_role(staff, array['support_lead','admin']) then
    raise exception 'this staff member may not correct orders';
  end if;
  if coalesce(length(trim(new_name)), 0) < 1 or length(new_name) > 80
     or coalesce(length(trim(new_address)), 0) < 5 or length(new_address) > 300 then
    raise exception 'name or address is not usable';
  end if;
  select * into o from online_orders where buyer_id = buyer and id = ord for update;
  if o.id is null or o.status not in ('placed','accepted','sent') then return false; end if;
  update online_orders set buyer_name = trim(new_name), address = trim(new_address), staff_changed_at = now()
    where buyer_id = buyer and id = ord;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, before, after, reason)
    values ('staff', staff::text, 'order.correct_delivery', 'order', buyer || '/' || ord,
            jsonb_build_object('name', o.buyer_name, 'address', o.address),
            jsonb_build_object('name', trim(new_name), 'address', trim(new_address)), why);
  return true;
end $$;

revoke all on function staff_has_role(uuid, text[]), staff_cancel_order(uuid, text, uuid, text),
  staff_correct_delivery(uuid, text, uuid, text, text, text) from public;
grant execute on function staff_cancel_order(uuid, text, uuid, text),
  staff_correct_delivery(uuid, text, uuid, text, text, text) to grappdash_app;
