-- Phase 8-3: a correction cancels a sale from a closed day; the sale itself stays.
-- A replacement is an ordinary sale that says which one it puts right.
alter table shop_sales add column replaces_id text;
create table shop_sale_corrections (
  account_id uuid not null,
  sale_id text not null,
  id text not null,
  corrected_at timestamptz not null,
  reason text not null,
  received_at timestamptz not null default now(),
  primary key (account_id, sale_id),
  foreign key (account_id, sale_id) references shop_sales (account_id, id)
);
grant select, insert on shop_sale_corrections to grapplive_app;
