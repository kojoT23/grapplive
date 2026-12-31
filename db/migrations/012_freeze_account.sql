-- Phase 8-16: customer service can lock a taken-over account, and later hand it back.
alter table accounts add column frozen_at timestamptz;
alter table products add column hidden_for_freeze boolean not null default false;
grant select (frozen_at) on accounts to grappdash_app;

create function allowed_staff(staff uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_accounts where id = staff and disabled_at is null
                 and role in ('support_lead','fraud_safety','admin'))
$$;

-- Signs out every device, refuses all log-ins, hides listings and pauses any deletion.
create function freeze_account(account uuid, staff uuid, why text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not allowed_staff(staff) then raise exception 'this staff member may not freeze accounts'; end if;
  if coalesce(length(trim(why)), 0) < 5 then raise exception 'give a reason'; end if;
  update accounts set frozen_at = now() where id = account and frozen_at is null and phone not like 'deleted-%';
  if not found then return false; end if;
  delete from sessions where account_id = account;
  update products set removed_at = now(), hidden_for_freeze = true where account_id = account and removed_at is null;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason)
    values ('staff', staff::text, 'account.freeze', 'account', account::text, why);
  return true;
end $$;

-- Only after the owner is verified. The old password stops working: the thief may know it.
create function unfreeze_account(account uuid, staff uuid, why text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not allowed_staff(staff) then raise exception 'this staff member may not unfreeze accounts'; end if;
  if coalesce(length(trim(why)), 0) < 5 then raise exception 'say how the owner was verified'; end if;
  update accounts set frozen_at = null, password_hash = null, failed_tries = 0, locked_until = null,
    delete_requested_at = null, delete_after = null where id = account and frozen_at is not null;
  if not found then return false; end if;
  delete from sessions where account_id = account;
  update products set removed_at = null, hidden_for_freeze = false, hidden_for_delete = false
    where account_id = account and (hidden_for_freeze or hidden_for_delete);
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason)
    values ('staff', staff::text, 'account.unfreeze', 'account', account::text, why);
  return true;
end $$;

revoke all on function allowed_staff(uuid), freeze_account(uuid, uuid, text), unfreeze_account(uuid, uuid, text) from public;
grant execute on function freeze_account(uuid, uuid, text), unfreeze_account(uuid, uuid, text) to grappdash_app;
