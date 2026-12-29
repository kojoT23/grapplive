-- Phase 8-6: the shop's backup file, one copy a day, the last 7 days kept.
create table shop_backups (
  account_id uuid not null references accounts(id),
  day date not null default current_date,
  body text not null,
  saved_at timestamptz not null default now(),
  primary key (account_id, day)
);
grant select, insert, update, delete on shop_backups to grapplive_app;
