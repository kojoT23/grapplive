-- Phase 8-0: customer app API, development database only.
create table accounts (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,            -- 233XXXXXXXXX
  created_at timestamptz not null default now()
);
create table sessions (
  token_hash text primary key,           -- the token itself is never stored
  account_id uuid not null references accounts(id),
  expires_at timestamptz not null
);
-- One account is one shop for now. The id comes from the phone, so a retry is harmless.
create table shop_sales (
  account_id uuid not null references accounts(id),
  id text not null,
  sold_at timestamptz not null,
  payment text not null check (payment in ('cash','momo','other','owing')),
  total_pesewas bigint not null check (total_pesewas >= 0),
  lines jsonb not null,
  received_at timestamptz not null default now(),
  primary key (account_id, id)
);

-- The customer app's own login. It can add and read sales, never change or delete them.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'grapplive_app') then
    create role grapplive_app login;
  end if;
end $$;
grant select, insert on accounts, shop_sales to grapplive_app;
grant select, insert, delete on sessions to grapplive_app;
