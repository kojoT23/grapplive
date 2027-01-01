-- Phase 8-19: several roles per person, idle sign-out support, and the dashboard's audit names.
create table staff_roles (
  staff_id uuid not null references staff_accounts(id),
  role text not null check (role in ('support_agent','support_lead','operations','kyc_reviewer','finance',
    'catalog_reviewer','dispatcher','rider_coordinator','seller_success','fraud_safety','admin')),
  primary key (staff_id, role)
);
insert into staff_roles select id, role from staff_accounts;
grant select, insert, delete on staff_roles to grappdash_app;

-- staff_accounts.role stays as the main role until the dashboard has switched over.
create function sync_main_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.role <> new.role then
    delete from staff_roles where staff_id = new.id and role = old.role;
  end if;
  insert into staff_roles values (new.id, new.role) on conflict do nothing;
  return new;
end $$;
create trigger staff_main_role after insert or update of role on staff_accounts
  for each row execute function sync_main_role();

create or replace function staff_has_role(staff uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff_accounts a join staff_roles r on r.staff_id = a.id
                 where a.id = staff and a.disabled_at is null and r.role = any(roles))
$$;
create or replace function allowed_staff(staff uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select staff_has_role(staff, array['support_lead','fraud_safety','admin'])
$$;

alter table staff_sessions add column last_seen_at timestamptz not null default now();
grant update (last_seen_at) on staff_sessions to grappdash_app;

-- One place gives every new audit row its agreed name and the staff member's roles.
alter table audit_events add column actor_role text;
create function tidy_audit_row() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.action := case new.action
    when 'staff.sign_in' then 'sign_in' when 'staff.sign_in_failed' then 'sign_in_failed'
    when 'staff.sign_out' then 'sign_out' when 'staff.create' then 'staff_created'
    when 'account.view' then 'customer_viewed' when 'order.cancel' then 'order_cancelled'
    when 'order.correct_delivery' then 'order_corrected' when 'account.freeze' then 'account_frozen'
    when 'account.unfreeze' then 'account_unfrozen' when 'account.keep' then 'account_kept'
    when 'account.delete_requested' then 'account_delete_requested' when 'account.erased' then 'account_erased'
    else new.action end;
  if new.actor_type = 'staff' then
    select string_agg(role, ',' order by role) into new.actor_role from staff_roles where staff_id::text = new.actor_id;
  end if;
  return new;
end $$;
create trigger audit_tidy before insert on audit_events for each row execute function tidy_audit_row();
