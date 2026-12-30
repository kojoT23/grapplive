-- Phase 8-9: cash-on-delivery orders, one listing per order.
-- Stock left = the seller's figure minus open orders, so a re-sent listing cannot undo a hold.
create table online_orders (
  buyer_id uuid not null references accounts(id),
  id text not null,
  seller_id uuid not null,
  product_id text not null,
  name text not null,
  quantity integer not null check (quantity between 1 and 100),
  unit_pesewas bigint not null,
  total_pesewas bigint not null,
  buyer_name text not null,
  buyer_phone text not null,
  address text not null,
  status text not null default 'placed' check (status in ('placed','accepted','sent','delivered','cancelled')),
  created_at timestamptz not null default now(),
  primary key (buyer_id, id),
  foreign key (seller_id, product_id) references products (account_id, id)
);
grant select, insert on online_orders to grapplive_app;
-- Customer service may read orders.
grant select on online_orders to grappdash_app;
