-- Phase 8-25: staff tags on buyers (never shown to them) and seller-paid vouchers.
create table buyer_tags (
  account_id uuid not null references accounts(id),
  tag text not null check (tag ~ '^[a-z0-9 _-]{2,30}$'),
  added_by uuid not null references staff_accounts(id),
  added_at timestamptz not null default now(),
  primary key (account_id, tag)
);
grant select on buyer_tags to grappdash_app;
create function staff_set_tag(account uuid, staff uuid, label text, present boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not staff_has_role(staff, array['support_agent','support_lead','fraud_safety','admin']) then
    raise exception 'not allowed to tag';
  end if;
  if present then
    insert into buyer_tags (account_id, tag, added_by) values (account, lower(trim(label)), staff) on conflict do nothing;
  else
    delete from buyer_tags where account_id = account and tag = lower(trim(label));
  end if;
  if not found then return false; end if;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, after)
    values ('staff', staff::text, case when present then 'tag_added' else 'tag_removed' end, 'account', account::text,
            jsonb_build_object('tag', lower(trim(label))));
  return true;
end $$;
revoke all on function staff_set_tag(uuid, uuid, text, boolean) from public;
grant execute on function staff_set_tag(uuid, uuid, text, boolean) to grappdash_app;

-- The seller gives the discount, so nobody owes anybody afterwards. Codes are unique across shops.
create table vouchers (
  code text primary key check (code ~ '^[A-Z0-9]{4,16}$'),
  seller_id uuid not null references accounts(id),
  off_pesewas bigint not null check (off_pesewas > 0),
  min_pesewas bigint not null check (min_pesewas > off_pesewas),
  max_uses integer not null check (max_uses between 1 and 1000),
  expires_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table online_orders add column voucher_code text references vouchers(code),
  add column discount_pesewas bigint not null default 0;
grant select, insert, update (active) on vouchers to grapplive_app;
grant update (voucher_code, discount_pesewas, total_pesewas) on online_orders to grapplive_app;
grant select on vouchers to grappdash_app;
