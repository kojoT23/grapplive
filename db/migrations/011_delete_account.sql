-- Phase 8-15: deleting an account waits 14 days, so an owner can stop a thief.
alter table accounts add column delete_requested_at timestamptz, add column delete_after timestamptz;
alter table products add column hidden_for_delete boolean not null default false;
grant update (delete_requested_at, delete_after) on accounts to grapplive_app;
grant update (hidden_for_delete) on products to grapplive_app;
grant insert on audit_events to grapplive_app;
grant select (delete_requested_at, delete_after) on accounts to grappdash_app;

-- Stops a pending deletion. Used by the owner (app) and by customer service (with a reason).
create function keep_account(account uuid, actor_type text, actor text, why text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update accounts set delete_requested_at = null, delete_after = null where id = account and delete_after > now();
  if not found then return false; end if;
  update products set removed_at = null, hidden_for_delete = false where account_id = account and hidden_for_delete;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason)
    values (actor_type, actor, 'account.keep', 'account', account::text, why);
  return true;
end $$;
revoke all on function keep_account(uuid, text, text, text) from public;
grant execute on function keep_account(uuid, text, text, text) to grapplive_app, grappdash_app;
