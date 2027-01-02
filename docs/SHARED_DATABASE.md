# Shared database: what GrappDashboard can read

One PostgreSQL database, two APIs. Only this repo changes the structure (files in
`db/migrations`, run in order). Ask here for new tables or fields.

Development: `postgresql://grappdash_app@localhost:5432/grapplive_dev`. Read only.
Money is in pesewas (100 = GHS 1). An account is one seller; join on `account_id`.

| Table | Fields |
|---|---|
| accounts | id, phone, created_at |
| products | account_id, id, name, price_pesewas, stock, status, category, details, removed_at, updated_at |
| online_orders | buyer_id, id, seller_id, product_id, name, quantity, unit_pesewas, total_pesewas, buyer_name, buyer_phone, address, status, created_at |
| online_order_events | buyer_id, order_id, status, by_account, at |
| shop_sales | account_id, id, sold_at, payment, total_pesewas, lines, customer_id, replaces_id, received_at |
| shop_sale_voids | account_id, sale_id, voided_at, reason, received_at |
| shop_sale_corrections | account_id, sale_id, id, corrected_at, reason, received_at |
| shop_customers | account_id, id, name, phone, credit_limit_pesewas, pay_by, updated_at |
| shop_debt_payments | account_id, id, customer_id, amount_pesewas, method, paid_at, voided_at |

A shop's takings exclude sales listed in voids or corrections.
Not readable: `sessions`, `shop_backups`.

## Staff (phase 8-14), for the Staff API to build on

| Table | Fields |
|---|---|
| staff_accounts | id, email, name, role, region, password_hash, totp_secret, last_totp_step, failed_tries, locked_until, disabled_at, created_at |
| staff_sessions | token_hash, staff_id, expires_at, created_at |
| audit_events | id, at, actor_type, actor_id, action, target_type, target_id, before, after, reason |

`grappdash_app` may write these three. It stays read only everywhere else.
Roles: support_agent, support_lead, operations, kyc_reviewer, finance, catalog_reviewer,
dispatcher, rider_coordinator, seller_success, fraud_safety, admin.

Sign-in rules the Staff API must follow:
1. Password (`lib/server/password.ts`), then the authenticator code (`lib/server/totp.ts`).
   Save the step that matched in `last_totp_step`.
2. Five wrong tries lock the account for 15 minutes. A disabled account cannot sign in.
3. Keep only the sha256 of a session token. Sessions last 8 hours at most.
4. Check role and `disabled_at` on every call.
5. Every change writes an `audit_events` row in the same transaction. Rows cannot be changed.

Differences from `BACKEND_DASHBOARD_NEEDS.md`: shoppers are `accounts` (not `users`), the role is a
column (no `staff_roles` table yet), and zones are not built.

## Deleting and recovering accounts (phase 8-15)

`accounts.delete_requested_at` and `delete_after` show a pending deletion (14 days).
Customer service stops one, after checking who is asking, with
`select keep_account(account_id, 'staff', staff_id, 'reason')`. It writes the audit row.
Staff never see or set passwords or codes. A phone number alone does not prove identity
(SIM swap): ask for more, such as recent orders or an ID check. Erased accounts cannot come back.

## Freezing a taken-over account (phase 8-16)

`select freeze_account(account_id, staff_id, 'reason')` signs out every device, refuses log-in,
hides listings and pauses deletion. `select unfreeze_account(account_id, staff_id, 'how verified')`
only after the owner is verified: it removes the old password, cancels any deletion and restores
listings. The owner then logs in with a code and sets a new password. Only support_lead,
fraud_safety and admin may call them. Open orders are not changed: check them.

## Staff order actions (phase 8-17)

- `select staff_cancel_order(buyer_id, order_id, staff_id, 'reason')`: releases the stock. A delivered
  order needs a reason like any other; both actions are for support_lead and admin. No money is moved: agree any cash refund separately.
- `select staff_correct_delivery(buyer_id, order_id, staff_id, name, address, 'reason')`: open orders only.

Both return false when nothing could be changed, and write the audit row themselves.

## Roles, idle sign-out and audit names (phase 8-19)

- `staff_roles (staff_id, role)` holds every role a person has. `staff_accounts.role` is the main one
  and is copied in automatically. Read roles from `staff_roles`.
- `staff_sessions.last_seen_at`: the Staff API updates it on each call and refuses a session idle
  for 15 minutes. Not enforced until the API does this.
- New audit rows are named as the dashboard asked (`sign_in`, `customer_viewed`, `order_cancelled`…),
  whatever name the code sends, and `actor_role` lists the roles held at that moment. Older rows keep
  their old names.

## Items ordered together (phase 8-22)

`online_orders.group_id` is shared by items ordered in one go. Each row is accepted or cancelled alone.

## Support and escalations (phase 8-24)

Read: `support_tickets` (status waiting_staff / waiting_customer / closed, `waiting_since` is the
response timer, `first_reply_at`), `support_messages` (`from_staff` null means the customer) and
`escalations` (`resolved_at` null means open).

Write only through: `staff_reply(ticket_id, staff_id, message)`, `staff_close_ticket(ticket_id, staff_id)`,
`staff_escalate(buyer_id, order_id, staff_id, reason)` (support roles) and
`staff_resolve_escalation(escalation_id, staff_id, outcome)` (support_lead, admin).

## Buyer tags and vouchers (phase 8-25)

- `buyer_tags (account_id, tag, added_by, added_at)`: staff only, never shown to buyers. Change with
  `staff_set_tag(account_id, staff_id, tag, true|false)`.
- `vouchers (code, seller_id, off_pesewas, min_pesewas, max_uses, expires_at, active)`: created by
  sellers, read only for staff. `online_orders.voucher_code` and `discount_pesewas` show its use;
  `total_pesewas` is already after the discount.
