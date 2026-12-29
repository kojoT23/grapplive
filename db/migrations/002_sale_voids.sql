-- Phase 8-2: a cancelled sale stays in the book; its cancellation is added beside it.
create table shop_sale_voids (
  account_id uuid not null,
  sale_id text not null,
  voided_at timestamptz not null,
  reason text not null,
  received_at timestamptz not null default now(),
  primary key (account_id, sale_id),
  foreign key (account_id, sale_id) references shop_sales (account_id, id)
);
grant select, insert on shop_sale_voids to grapplive_app;
