# What GrappDashboard needs from the backend

For `docs/BACKEND_READINESS.md`. Written by the GrappDashboard side. Status: a request list, not a design.
The app repo owns the database schema and the app API. GrappDashboard owns its screens and the Staff API,
creates no shared tables, and asks for what it needs here.

Full background (scope, exception rules, worst-case plan): the GrappDashboard specification doc
(`ROADMAP.md` §17 has a short version; stage 1 is phase 7-D1).

## A. Choices that are hard to change later (please include in 8a)

1. **Staff are not shoppers.** Staff accounts are their own table (not a flag on `users`), with their own
   sign-in, second step, short sessions and keys. A role plus an optional region/zone scope.
   Today staff are identified by phone number; that goes away.
2. **An append-only audit log from the first migration.** Every staff or system action that changes
   money, status, access to ID photos or guarantor details writes one row in the same transaction:
   actor type and id, action, target, before, after, reason, time. The logged guarantor reveal
   (phase 7-B10) is the model. No updates or deletes on this table.
3. **Money as a ledger, in integer pesewas.** One ledger table; cash, escrow, refunds, payouts and partner
   statements are entries in it. The prototype stores `amountGHS` as a number in cedis (with exact
   rounding since 7-B18); the API converts to and from pesewas at the boundary.
4. **A delivery is a chain of legs, with a carrier on each.** Fields: carrier type (own rider, partner,
   seller), partner id, proof level (1 code entered by the courier, 2 buyer confirms receipt, 3 staff
   confirm with evidence), handover receipts. Launch with one leg, but do not bake in "one rider, one parcel".
5. **Geography as data.** Zone records (region, city, zone) that fees, partner coverage, staff scope,
   windows and alert thresholds attach to.
6. **Rules as settings.** Thresholds, fees, windows, float caps, per-zone order caps and the circuit
   breakers are rows, editable by staff and logged, not constants in code.
7. **Backend-issued UUIDs, UTC timestamps, one set of status names** (see section F).
8. **Sensitive fields encrypted and reachable only through the Staff API:** ID photos, guarantor details,
   payout numbers, vehicle plates (as `useRiderPrivateStore` does today).

## B. Existing data GrappDashboard reads (and changes only through functions)

users, sellers and shops, products, orders and order items, deliveries, riders and rider status,
rider ID submissions, seller verification requests, disputes, refunds, cash ledger entries, pricing
settings, notifications (the shared staff inbox), rider private details (staff reveal only).

## C. New tables GrappDashboard needs the schema owner to create

staff_accounts, staff_roles (+ region scope), staff_sessions, audit_events, zones, zone_settings,
exception_thresholds, circuit_breakers, partners, partner_rate_cards, partner_couriers,
partner_statements, partner_cash_entries, delivery_claims (lost or damaged parcels),
seller_health (score and warning history), saved_replies, support_tickets and ticket_messages
(later, with the support inbox).

## D. Actions as database functions (one place for each rule)

Every function takes `actor` (staff id, user id or system) and, where staff act, a required `reason`,
and writes its audit row in the same transaction.

- Deliveries: assign, reassign, cancel, confirm delivered with evidence (proof level 3), record failed
  attempt with reason, start return to seller, assign to partner.
- Cash: record handover, settle, open or resolve a cash dispute, mark rider liable, close the day.
- Refunds and disputes: approve and pay a refund, reject or resolve a dispute, void an order.
- Escrow: hold, release (early or on schedule), override (two approvers above a set amount).
- Trust: approve or reject a seller verification or rider ID (with note), suspend or reactivate a rider
  or seller, reveal guarantor details or ID photos (logged).
- Settings: change pricing, thresholds, zone settings, circuit breakers (pause cash on delivery, pause a
  partner, cap orders per zone).
- Staff admin: create staff, change role or scope, deactivate, force sign-out.

## E. Read models (views) the dashboard needs

- Exception queue: every open item with type, owner, age and next action (late, unassigned, cash
  overdue, refund stuck, ID waiting, dispute waiting).
- Counts per section for the side menu and overview.
- Order 360: one order with timeline, payment and escrow state, delivery legs, disputes, refunds
  and audit trail.
- Audit log search; daily measures (first-attempt rate, on-time, cash gap, refund time, cost per delivery).
- Reports run on a read copy so they cannot slow checkout.

## F. Status names to freeze (current prototype values)

- Delivery: offered, scheduled, heading_to_pickup, at_pickup, out_for_delivery, at_dropoff, delivered,
  failed, returning, returned, cancelled.
- Order: awaiting_confirmation, ready_to_pack, preparing, ready_for_pickup, rider_assigned,
  out_for_delivery, delivered, cancelled.
- Cash entry: held, handover_pending, settled, disputed, rider_liable.
- Dispute: open, refunded, rejected. Refund: pending, paid. Refund source: buyer_cancelled,
  seller_cancelled, dispute, voided_by_staff.
- Rider ID: none, pending, approved, rejected. Verification: pending, approved, rejected.
- Actor roles (audit): buyer, seller, rider, staff, system.
- Additions the dashboard will ask for: proof level (1, 2, 3), carrier type, claim status.

## G. Staff API

Separate address, sign-in, tokens, keys and deploy from the app API; every call checks role and region
and writes an audit row; lower rate limits; optional device or network restriction. It calls the same
database functions as the app API, so a staff action can never reach a state a customer action cannot.

## H. Until the backend exists

GrappDashboard stays inside the app repo at `/grappdashboard` (same origin), because the staff screens
read data saved in each browser. It can move to its own repository and deployment once the Staff API
returns real data.
