-- Phase 8-10: accept, send, deliver, cancel. Every change is recorded with who made it.
create table online_order_events (
  buyer_id uuid not null,
  order_id text not null,
  status text not null,
  by_account uuid not null references accounts(id),
  at timestamptz not null default now(),
  primary key (buyer_id, order_id, status),
  foreign key (buyer_id, order_id) references online_orders (buyer_id, id)
);
grant select, insert on online_order_events to grapplive_app;
grant update (status) on online_orders to grapplive_app;
grant select on online_order_events to grappdash_app;

-- When the seller last gave a new stock figure.
alter table products add column stock_set_at timestamptz not null default now();

-- Units spoken for: open orders, and ones delivered since that figure was given.
create function held_units(seller uuid, product text) returns integer language sql stable as $$
  select coalesce(sum(o.quantity), 0)::int
  from online_orders o join products p on p.account_id = o.seller_id and p.id = o.product_id
  where o.seller_id = seller and o.product_id = product and (
    o.status in ('placed','accepted','sent') or
    (o.status = 'delivered' and exists (select 1 from online_order_events e
       where e.buyer_id = o.buyer_id and e.order_id = o.id and e.status = 'delivered' and e.at > p.stock_set_at)))
$$;
