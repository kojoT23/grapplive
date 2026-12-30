-- Phase 8-7: online listings (never till items), and GrappDashboard's own login.
create table products (
  account_id uuid not null references accounts(id),
  id text not null,
  name text not null,
  price_pesewas bigint not null check (price_pesewas > 0),
  stock integer not null check (stock >= 0),
  status text not null check (status in ('live','out_of_stock','draft','paused')),
  category text not null,
  details jsonb not null,            -- the listing as the app holds it, photos included
  removed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (account_id, id)
);
grant select, insert, update on products to grapplive_app;

-- Customer service: read only for now. No sign-in sessions, no backup files.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'grappdash_app') then
    create role grappdash_app login;
  end if;
end $$;
grant select on accounts, products, shop_sales, shop_sale_voids, shop_sale_corrections,
  shop_customers, shop_debt_payments to grappdash_app;
