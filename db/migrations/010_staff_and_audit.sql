-- Phase 8-14: staff accounts (never shoppers), their sessions, and an append-only audit log.
-- The Staff API (GrappDashboard) signs staff in. The customer app cannot read any of this.
create table staff_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  role text not null check (role in ('support_agent','support_lead','operations','kyc_reviewer','finance',
    'catalog_reviewer','dispatcher','rider_coordinator','seller_success','fraud_safety','admin')),
  region text,                        -- null: every region
  password_hash text not null,        -- "salthex:hashhex", scrypt, 32 bytes
  totp_secret text not null,          -- base32. Encrypt before real use.
  last_totp_step bigint,              -- a code cannot be used twice
  failed_tries integer not null default 0,
  locked_until timestamptz,
  disabled_at timestamptz,
  created_at timestamptz not null default now()
);
create table staff_sessions (
  token_hash text primary key,        -- sha256 of the token
  staff_id uuid not null references staff_accounts(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table audit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('buyer','seller','rider','staff','system')),
  actor_id text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  before jsonb,
  after jsonb,
  reason text
);
create function audit_is_append_only() returns trigger language plpgsql as $$
begin raise exception 'audit_events cannot be changed or deleted'; end $$;
create trigger audit_no_change before update or delete or truncate on audit_events
  for each statement execute function audit_is_append_only();

grant select, insert, update on staff_accounts to grappdash_app;
grant select, insert, delete on staff_sessions to grappdash_app;
grant select, insert on audit_events to grappdash_app;
