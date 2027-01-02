-- Phase 8-22: items ordered together share a group id. Each is still accepted or cancelled alone.
alter table online_orders add column group_id text;
