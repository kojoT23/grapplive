# Backend readiness: GRAPPlive app and GrappDashboard

Updated 27 Dec 2026 against `main` at 57cff76. **No backend exists yet.** `ROADMAP.md`
and the code win over this file. GrappDashboard's request list is in
`docs/BACKEND_DASHBOARD_NEEDS.md`.

## 1. Who owns what

| App side (this repo's owner) | GrappDashboard side |
|---|---|
| App screens: buyer, seller, shop, attendant, rider | Staff screens |
| App API (`/api/v1`) | Staff API (`/staff/v1`), separate address, keys and deploy |
| **Database schema and all migrations** | Creates no tables; asks here |
| Database functions for every money and status rule, staff actions included | Calls them |
| Read views the dashboard needs | Says which columns and filters |
| Shared types and status names | Uses them |

One PostgreSQL database (proposed: Supabase). Two APIs on top of the same functions.

## 2. Rules for both sides

1. UUIDs from the backend (the app may create them offline), UTC timestamps.
2. Money in integer pesewas in the database. The APIs convert.
3. Financial and audit records are never updated or deleted; add a correcting entry.
4. The actor in a database function comes from the signed-in session, **never from a
   value the caller sends**.
5. Every staff or system change to money, status or private data writes its audit row
   in the same transaction.
6. Status names are frozen as listed in the dashboard document, section F (checked
   against the code).

## 3. App side scope

- **Sign-in:** phone code for buyers, sellers, attendants and riders.
- **Shop sync:** two books per account (shop, online). A repeat upload changes nothing.
  A sale already made offline is never rejected: it is saved and flagged if it broke a
  rule. Stock is a list of movements, not one overwritten number.
- **Catalogue, orders, stock reservation and price checks.**
- **Riders:** one offer to one rider with a server timer, delivery and pickup codes
  checked on the server (staff never see the delivery code), waiting rule, ratings.
- **Payments, escrow, payouts:** after business registration and a licensed provider.
- **Files and alerts:** private storage for ID photos; push, SMS for serious matters.

## 4. Answers to the dashboard's requests

| Item | Answer |
|---|---|
| A1 Staff accounts apart | Yes. Own table and tokens; the app API refuses staff tokens. |
| A2 Audit log | Yes, in the first migration. |
| A3 Ledger in pesewas | Yes, for platform money. **A shop's own till cash is not platform money** and stays out of that ledger. |
| A4 Delivery legs | Yes, from the start, launching with one leg. |
| A5 Zones | Yes. |
| A6 Rules as settings | Yes. Each order also keeps the fees and shares in force when placed, so a later change never rewrites it. |
| A7 IDs, time, statuses | Yes. |
| A8 Sensitive fields | **Change:** not Staff API only. Riders and sellers must add and see their own through the app API. Staff reveal goes through the Staff API and is logged. |
| B Existing data | Yes. The app side creates these tables; changes go through functions. |
| C New tables | Yes. Staff, audit and zones first; partners, claims, seller health and support when first used. |
| D Actions | Yes, as database functions. |
| E Views | Yes. A read copy later, when load needs it. |
| G Staff API | Yes. |
| H Stays in this repo for now | Yes, with section 5. |

**Proposed addition:** staff cannot read a shop's sales book, customers or debts, except
through a logged support action the owner asked for.

## 5. Sharing one repo until the dashboard moves out

- Dashboard work stays in `app/grappdashboard`, `components/grappdashboard` and
  `lib/grappdashboard`.
- Ask here before changing shared stores, types, `app/globals.css`, `public/sw.js`,
  layouts or packages. Moving an existing `/grappstore/ops` screen counts.
- Pull before starting and before pushing. Small commits. Never force-push `main`.
- Each side marks its `ROADMAP.md` phases: app 8a onward, dashboard 7-D1 onward.

## 6. Build order (app side)

1. **8a:** core tables, staff accounts, audit log, ledger, zones, sign-in.
2. **8b:** shop sync and backup.
3. **8c:** catalogue and orders.
4. **8d:** riders, delivery legs and codes.
5. **8e:** staff action functions and views.
6. **8f:** payments, escrow and payouts.

## 7. Decide before building

Supabase; whether staff sign-in uses the same auth service; business registration and
payment provider; data protection (ID photos, voice notes, customer numbers, location);
commission billed or netted; Instant Confirm charge on refunds; rider cash share;
neighbourhood shop commission; staff role list; two-approver amount for escrow override.

## 8. Change log

- 27 Dec 2026 (app): first version.
- 27 Dec 2026 (app): owners and scope set; answered the dashboard's requests.
