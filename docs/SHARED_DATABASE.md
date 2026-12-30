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
