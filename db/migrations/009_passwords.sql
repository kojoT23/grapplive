-- Phase 8-12: passwords (stored scrambled), wrong-try lock, and how a session began.
alter table accounts add column password_hash text,
  add column failed_tries integer not null default 0,
  add column locked_until timestamptz;
alter table sessions add column by_code boolean not null default false;
grant update (password_hash, failed_tries, locked_until) on accounts to grapplive_app;
-- Customer service may see who has an account, never a password.
revoke select on accounts from grappdash_app;
grant select (id, phone, created_at, locked_until) on accounts to grappdash_app;
