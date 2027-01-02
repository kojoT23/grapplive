-- Phase 8-24: customer support conversations and escalations. Messages are only ever added.
create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id),
  subject text not null check (length(subject) between 3 and 100),
  status text not null default 'waiting_staff' check (status in ('waiting_staff','waiting_customer','closed')),
  created_at timestamptz not null default now(),
  waiting_since timestamptz,           -- when the customer started waiting: the response timer
  first_reply_at timestamptz
);
create table support_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references support_tickets(id),
  from_staff uuid references staff_accounts(id),   -- null: the customer
  body text not null check (length(body) between 1 and 1000),
  at timestamptz not null default now()
);
create table escalations (
  id bigint generated always as identity primary key,
  buyer_id uuid not null,
  order_id text not null,
  reason text not null,
  raised_by uuid not null references staff_accounts(id),
  raised_at timestamptz not null default now(),
  resolved_by uuid references staff_accounts(id),
  resolved_at timestamptz,
  resolution text,
  foreign key (buyer_id, order_id) references online_orders (buyer_id, id)
);
create unique index one_open_escalation on escalations (buyer_id, order_id) where resolved_at is null;

-- Keeps the status and the timer right whoever writes.
create function support_message_added() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_staff is null then
    update support_tickets set status = 'waiting_staff', waiting_since = coalesce(waiting_since, new.at) where id = new.ticket_id;
  else
    update support_tickets set status = 'waiting_customer', waiting_since = null,
      first_reply_at = coalesce(first_reply_at, new.at) where id = new.ticket_id;
  end if;
  return new;
end $$;
create trigger support_message_status after insert on support_messages
  for each row execute function support_message_added();

grant select, insert on support_tickets, support_messages to grapplive_app;
grant select on support_tickets, support_messages, escalations to grappdash_app;

create function staff_reply(ticket uuid, staff uuid, message text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not staff_has_role(staff, array['support_agent','support_lead','admin']) then raise exception 'not allowed to reply'; end if;
  perform 1 from support_tickets where id = ticket and status <> 'closed' for update;
  if not found then return false; end if;
  insert into support_messages (ticket_id, from_staff, body) values (ticket, staff, trim(message));
  return true;
end $$;
create function staff_close_ticket(ticket uuid, staff uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not staff_has_role(staff, array['support_agent','support_lead','admin']) then raise exception 'not allowed to close'; end if;
  update support_tickets set status = 'closed', waiting_since = null where id = ticket and status <> 'closed';
  if not found then return false; end if;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id)
    values ('staff', staff::text, 'ticket_closed', 'ticket', ticket::text);
  return true;
end $$;
create function staff_escalate(buyer uuid, ord text, staff uuid, why text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not staff_has_role(staff, array['support_agent','support_lead','admin']) then raise exception 'not allowed to escalate'; end if;
  if coalesce(length(trim(why)), 0) < 5 then raise exception 'give a reason'; end if;
  insert into escalations (buyer_id, order_id, reason, raised_by) values (buyer, ord, trim(why), staff) on conflict do nothing;
  if not found then return false; end if;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason)
    values ('staff', staff::text, 'escalated', 'order', buyer || '/' || ord, why);
  return true;
end $$;
create function staff_resolve_escalation(escalation bigint, staff uuid, outcome text) returns boolean
language plpgsql security definer set search_path = public as $$
declare e escalations;
begin
  if not staff_has_role(staff, array['support_lead','admin']) then raise exception 'not allowed to resolve'; end if;
  if coalesce(length(trim(outcome)), 0) < 5 then raise exception 'say what was done'; end if;
  update escalations set resolved_by = staff, resolved_at = now(), resolution = trim(outcome)
    where id = escalation and resolved_at is null returning * into e;
  if e.id is null then return false; end if;
  insert into audit_events (actor_type, actor_id, action, target_type, target_id, reason)
    values ('staff', staff::text, 'escalation_resolved', 'order', e.buyer_id || '/' || e.order_id, outcome);
  return true;
end $$;

revoke all on function staff_reply(uuid, uuid, text), staff_close_ticket(uuid, uuid),
  staff_escalate(uuid, text, uuid, text), staff_resolve_escalation(bigint, uuid, text) from public;
grant execute on function staff_reply(uuid, uuid, text), staff_close_ticket(uuid, uuid),
  staff_escalate(uuid, text, uuid, text), staff_resolve_escalation(bigint, uuid, text) to grappdash_app;
