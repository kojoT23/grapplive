-- Phase 8-5: the shop's regulars and what they have paid back.
-- Debt = owing sales (less cancelled and corrected ones) minus payments (less cancelled ones).
alter table shop_sales add column customer_id text;
create table shop_customers (
  account_id uuid not null references accounts(id),
  id text not null,
  name text not null,
  phone text,
  credit_limit_pesewas bigint,
  pay_by date,
  updated_at timestamptz not null default now(),
  primary key (account_id, id)
);
create table shop_debt_payments (
  account_id uuid not null references accounts(id),
  id text not null,
  customer_id text not null,
  amount_pesewas bigint not null check (amount_pesewas > 0),
  method text not null check (method in ('cash','momo')),
  paid_at timestamptz not null,
  voided_at timestamptz,
  primary key (account_id, id)
);
grant select, insert, update on shop_customers to grapplive_app;
grant select, insert, update (voided_at) on shop_debt_payments to grapplive_app;
