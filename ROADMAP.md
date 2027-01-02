# GRAPPlive — Pre-Backend Roadmap

Companion to `AGENTS.md` (product/UX spec). This document is an engineering
audit of the current frontend-only prototype (Next.js + Zustand +
localStorage, no backend, no database, no real auth) — written to catch
data-model mistakes while they're still just TypeScript types, before a
real schema exists and every fix becomes a migration.

Each item is marked:
- 🔴 **Fix before backend** — cheap now, expensive (schema migration /
  data-loss risk) if left until after tables exist.
- 🟡 **Live bug** — broken today, independent of backend timing.
- 🟢 **Deliberately deferred** — correctly unstarted per AGENTS.md's own
  phase sequencing, listed here so it's a documented decision, not a gap
  discovered by surprise later.
- ⚪ **Cosmetic** — zero functional impact, cheap whenever convenient.
- ✅ **Resolved** — fixed, with the commit that fixed it.

---

## 1. Identity & scoping — the critical section

Everything in this section stems from one root cause: **the app had a real
session layer (`useAppStore`: phone, OTP verification, `shop`/`sell`/
`grapplive_staff` roles) that was completely disconnected from the
Seller/Store/Product/Customer data layer.** Picking "Sell" at
`/auth/role-selector` used to only set `activeRole = "sell"` on the
session — it never created a `Seller` record, and never linked the
verified phone number to a seller id. Every seller-facing page
(`/products`, `/storefront`, `/storefront/go-live`, `/dashboard`) hardcoded
`const CURRENT_SELLER_ID = "s1"`, independent of who was actually signed
in.

**Status: 1.1, 1.4, and 1.5 (type half) are resolved.** A real, isolated
seller identity gets created the moment a new phone picks "Sell,"
Customer records are properly per-seller, and seller contact info is one
consistent shape, and the storefront profile (about/socials/logo/banner)
is per-seller too. What's still open is narrower and backend-blocked:
1.2 (`Seller` as its own backend-ready record) and 1.3 (`Order` buyer
identity — itself needed before 1.4's `orderHistory` can become real).

### 1.1 ✅ Resolved — no Seller record was created on signup
`/auth/role-selector` → `addRole("sell")` used to never create a seller
identity at all. Fixed: new `lib/store/useSellerIdentityStore.ts`, a
persisted phone → seller id mapping, created the moment a phone picks
"Sell" for the first time. The first phone to do so in a browser inherits
the demo seller ("s1") and its fixture data, so nothing broke for
existing sessions; any different phone after that gets a genuinely new,
empty identity instead of silently sharing s1's data. Signup also gained
the one field it was missing to make this real — a shop name, prompted
for only when creating a new (non-demo) identity. Every hardcoded
`CURRENT_SELLER_ID = "s1"` across the seller-facing pages now resolves
dynamically via `useCurrentSellerId()` / `getCurrentSellerIdSync()`.
*Commit: "Create a real seller identity on signup (ROADMAP.md §1.1)."*

**Follow-up, now also resolved:** `useStoreProfileStore` (about/socials/
logo/banner) still only represented one seller after the pass above — a
second seller on the same device would have seen and overwritten the
first one's storefront profile. It was left open deliberately, and was
then wrongly described as needing a backend; it doesn't, it's client-side
keying exactly like `useSellerIdentityStore`. Fixed: state is now
`profiles: Record<sellerId, ...>`, components read it through
`useCurrentStoreProfile()`, and persisted data migrated (version 1) so
anyone with the old flat shape keeps their edits under the demo seller.
8 tests cover seeding, per-seller isolation and the migration. *Commit:
"Make the storefront profile store per-seller (ROADMAP.md §1.1
follow-up)."*

**Correction — scoping gaps found afterwards.** The line above that every
seller page resolves dynamically was true of the hardcoded id, not of what
the pages display. Testing the per-seller profile turned up three pages
that still showed other sellers' data: `/orders` (every seller's groups,
plus GrappStore's), the buyer-request list on `/storefront` (any seller
could see and reply to any request), and a new seller's own shop name,
which was stored at signup but never shown. All three fixed — orders and
requests now filter by the signed-in seller, and `useCurrentSellerName()`
supplies the name. *Commit: "Scope /orders, buyer requests and the shop
name to the signed-in seller."*

**Also closed, same audit:** `usePayoutsStore` used to hold one balance,
one MoMo number and one history shared by every seller, so a second seller
could see and "withdraw" the first seller's balance. It's now keyed by
seller id (read via `useCurrentPayouts()`), the demo seller starts from the
fixtures, a new seller starts empty with no MoMo number, and a first number
is set directly (unverified) while changing an existing one still goes
through the 24h cooling-off. Old flat localStorage data migrates under the
demo seller. Covered by `lib/store/usePayoutsStore.test.ts`. *Commit:
"Scope payouts to a seller (ROADMAP.md §1 follow-up)."*

**Also closed, same audit:** `useLiveSessionStore` held a single scheduled
session for the whole device, so a second seller opening the go-live page
saw the first seller's session, and scheduling their own silently
overwrote it. It's now keyed by seller id (one slot per seller); the buyer
live page and the seller-page banner read the slot for the seller id in
their URL. An old saved session migrates into its own seller's slot.
Covered by `lib/store/useLiveSessionStore.test.ts`. *Commit: "Scope live
sessions to a seller."*

**Also closed, same area:** `/live/[id]` used to resolve a session's
pinned product from the static fixture list, so a product created after
the app shipped got no working "View product" link on the buyer's side.
It now resolves against the reactive catalog store. *Commit: "/live/[id]
resolves its pinned product from the reactive catalog store."*

### 1.2 🔴 Seller identity is reconstructed from `Product[0]`, not its own record
`sellers.ts`'s `getSellerById` filters `catalogProducts` by `sellerId` and
reads `sellerName`/`sellerOrdersCompleted`/`sellerReplyTime` off whichever
product happens to be first in that filtered list. There is no `Seller`
table — a seller's identity is denormalized *onto every product row*
instead of the other way around. A seller with zero products (a normal
state: brand new signup, or they delete everything) currently resolves to
`undefined` — they stop existing. Needs: `Seller` as its own record;
products reference it by id, never the reverse.

**Contact details fixed in 7u:** the other half of this problem was contact details (WhatsApp number, Instagram and so on) copied onto each product, so a new seller's products had none and a changed number never reached products already listed; the shop page read the first product's copy. Buyers now see the seller's current details from their own record (their saved profile; see `lib/seller/contact.ts`). The seller's name, orders completed and reply time are still copied onto products; that part and the public profile page still wait for a real seller table on a server.

**Partially addressed by 1.1, not fully:** a new seller's own
`name`/`ordersCompleted`/`replyTime` now come from the real identity
record (`useSellerIdentityStore`), not `Product[0]` — so a brand-new
seller adding their first product correctly stamps their own name onto
it, not "undefined" or s1's. `getSellerById` itself is unchanged, though,
and still can't resolve a seller who exists only in
`useSellerIdentityStore` with zero products yet. The seller-owned pages
(their own `/storefront`, `/products`) already degrade gracefully via
existing `seller?.` fallbacks. Their buyer-facing public profile
(`/seller/[newId]`) will correctly 404 for now, and that specific part
isn't a frontend bug to fix — a seller who only exists in their own
browser's localStorage genuinely can't be visible to a buyer on a
different device without a backend. That's the real remaining shape of
this item: `getSellerById` reading from a real `Seller` table instead of
`catalogProducts`, which only makes sense once that table exists
server-side.

### 1.3 🔴 `Order` has no buyer identity field at all
`Order`/`OrderGroup` (in `lib/mock-data/orders.ts`) have no `buyerId` or
`buyerPhone` anywhere. Orders aren't scoped to anyone. Same root issue as
1.1, mirrored on the buyer side.

### 1.4 ✅ Design decision made and applied — `Customer` scoping
**Decision:** per-seller, not global. Matches industry precedent exactly —
Shopify, Etsy, and standard B2B CRM tools (Salesforce, HubSpot) all scope
customer/contact data to one seller's relationship with a buyer, never
shared across sellers on the same platform, even though the underlying
buyer identity is shared. The reasoning carries over directly: privacy (a
buyer's relationship with one business isn't every business's to see) and
competitive separation (GRAPPlive sellers are often direct competitors —
letting one see another's tags/notes on a shared buyer would hand over
competitive intelligence). The buyer *identity* stays global — see 1.3 —
it's the relationship data (tags, notes, this-seller's-view-of-their-order-
history) that's per-seller.

**Applied:** `Customer` gained `sellerId`; `/customers` and
`/customers/[id]` now scope and ownership-check against
`useCurrentSellerId()`, same pattern as products. *Commit: "Scope Customer
records to a seller (ROADMAP.md §1.4 decision applied)."*

**Still open, and this is the real remaining shape of 1.2/1.4 together:**
`useCustomersStore`'s `orderHistory` is still hand-typed fixture data, not
derived from real `Order` rows — because per 1.3, `Order` has no buyer id
to join against yet. A real `Customer` becomes a `(sellerId, buyerId)`
pair with a *computed* view over that seller's real orders with that real
buyer — not a stored `orderHistory` field at all. That depends on 1.3
landing first, which depends on a backend existing.

### 1.5 ✅ Resolved (type), still open (data) — seller contact info existed in two different shapes
`SellerSocials` (whatsapp/signal/telegram/tiktok/instagram) was
denormalized onto every `CatalogProduct`. `StoreSocials` (whatsapp/
instagram/tiktok/facebook — a *different* field list) lived separately on
`Store`. Fixed the type half: `StoreSocials` is now a type alias for
`SellerSocials` (which gained `facebookHandle`), so there's one shape
instead of two mismatched ones — the one existing import site
(`useStoreProfileStore.ts`) didn't even need to change. *Commit: "Merge
SellerSocials and StoreSocials into one type (ROADMAP.md §1.5)."*

**Still open, same root cause as 1.2:** the *data* is still denormalized
onto both `Product` and `Store` separately — if a seller updates their
WhatsApp number today, neither copy is authoritative, just consistently
shaped now. Properly fixing that means `Store`/`Seller` becoming the one
source of truth other things reference, which depends on 1.2 (`Seller` as
its own record) landing first.

---

## 2. Live bugs (independent of backend timing)

### 2.1 ✅ Resolved — `useCustomersStore` isn't persisted
No `persist` middleware, no `hasHydrated` — unlike every other store in
this codebase. Every tag added, every note typed into a customer's profile
in the CRM UI was lost on page reload. Fixed: wrapped in `persist()` +
`safeJSONStorage`, matching every other store; `selectedIds`/
`isSelectMode` deliberately excluded from persistence via `partialize`
(bulk-select UI state, not data worth surviving a reload — and `Set`
doesn't serialize to JSON cleanly anyway). Also fixed a related latent
bug found while wiring this up: `/customers/[id]`'s `notesDraft` field
would have locked onto the pre-hydration (empty) notes value and never
resynced. *Commit: "Persist useCustomersStore — CRM tags/notes no longer
lost on reload."*

### 2.2 ✅ Resolved — `status` and `stockCount` could silently disagree
`CatalogProduct.status` was a field the seller manually picked;
`stockCount` a separate number nothing kept in sync — a product could sit
at `stockCount: 0` while still marked `status: "live"`. Resolved the
underlying question (manual vs. derived) in favor of derived:
`useCatalogStore`'s `normalizeStatus` now enforces it on every write — a
live product that hits zero stock auto-flips to `out_of_stock`,
restocking auto-flips it back to `live`. `draft`/`paused` stay fully
seller-controlled regardless of stock level. This also explains, rather
than needing to fix, the other half of the original finding: the two
forms' manually-selectable status options not matching is fine now that
`out_of_stock` is never meant to be a manual choice on either one.
*Commit: "status and stockCount can no longer silently disagree
(ROADMAP.md §2.2)."*

---

## 3. AGENTS.md §32 entities with no implementation yet

Confirmed via full-repo search — genuinely zero code, not just hard to
find. Most of these are correctly sequenced for later per AGENTS.md's own
phase list (§29-ish "Phase 1 — Commerce foundation"), so this section is
**not a bug list** — it's a documented confirmation of what's deliberately
not started, so nothing here is discovered as a surprise gap later.

- 🟢 **Notification** — no store, no UI, despite AGENTS.md §34 already
  speccing notification behavior in the abstract.
- 🟢 **Dispute** — no implementation.
- 🟢 **Verification (as a flow)** — `VerifiedTier` exists as a display
  badge (`verified_producer` / `trusted_import` / `top_seller`), but
  there's no seller-facing "apply for verification" / document-submission
  flow behind it yet.
- 🟢 **Promotion, Preorder, GroupBuy, Affiliate, Commission** — zero
  implementation. All later-phase per your own document.
- 🟡/🟢 **Rider** — `OrderGroup.riderName` is a bare string, not a real
  Rider account/entity. Fine for now (delivery is listed as "Coming soon"
  in the role selector itself), flagged so a real `Rider` table isn't
  designed as an afterthought when delivery work actually starts.

---

## 4. Data integrity / linkage gaps in what does exist

### 4.1 🟡/🟢 Reviews aren't linked to real orders or accounts
`Review.authorName` is a plain string; `verifiedPurchase` is a static
boolean, not derived from an actual matching `Order`. Lower priority than
section 1 — there's no review-*submission* flow yet (confirmed: no
"write a review" UI anywhere), so this is currently pure read-only fixture
display. Worth fixing at the same time a submission flow gets built, not
before.

### 4.2 ⚪→🔴 (later) All record ids are client-generated, sequential, per-store
`p1`/`p2`... (products), `o1`/`o2`... (orders), `req1`/`req2`... (buyer
requests), `po-req-<timestamp>-N` (payouts) — each store keeps its own
"highest existing suffix + 1" counter. Fine for a single device today;
will collide the moment two people create records concurrently against a
shared backend. Not urgent to change now (nothing to change it *to* yet),
but the ID scheme should become backend-issued (UUID/ULID) as part of the
backend migration, not ported as-is.

### 4.3 🟢 `unitsSold` is a static fixture number, not a computed aggregate
Added during the catalog unification, explicitly commented as a
placeholder for "Best Selling" sorting. In a real system this must be
computed from real `OrderItem` rows, never stored/incremented as a column
sellers or buyers could influence directly.

### 4.4 🟢 Per-variant stock isn't modeled
`ProductColorVariant` is just `{ label, hex }` — one shared `stockCount`
covers the whole product, so "12 in Kente-print, 0 in plain black" isn't
representable. May genuinely not matter for MVP depending on how your
sellers actually manage stock — flagged as a decision, not a defect.

---

## 5. Cosmetic

### 5.1 ⚪ Inconsistent localStorage key naming
Roughly half the persisted stores use `"grapplive-*"`, the other half
`"grapplelive-*"` (extra "le") as their storage key prefix — a leftover
from an earlier project name, evidently not fully migrated:

| `grapplive-*` (short) | `grapplelive-*` (long) |
|---|---|
| useCatalogStore, useLiveSessionStore, usePayoutsStore, useStoreProfileStore | useAppStore, useOrdersStore, useFollowingStore, useGrappStoreCartStore, useWishlistStore, useCartStore |

Zero functional impact (each key is internally consistent, no collisions)
— purely worth a cleanup pass whenever convenient, ideally before real
users' localStorage has either spelling baked into it.

---

## 6. What's already right — don't second-guess these in a redesign

- **`Order` → `OrderGroup` → `OrderItem`** correctly *snapshots*
  `itemName`/`priceGHS`/`sellerName` at the moment of purchase rather than
  re-deriving them live from the current product/seller record. This is
  the right call — an order should always show what was actually paid,
  even after a price changes or a seller renames their store. Don't
  "normalize this away" by mistake later; it's intentional denormalization
  for historical accuracy, a different (correct) use of the pattern that
  section 1 flags as wrong elsewhere.
- **`Product.sourceType`** (`"marketplace" | "grapplive"`) cleanly
  separates GrappStore-owned inventory from seller-listed inventory,
  matching AGENTS.md §40 exactly.
- **The `hasHydrated` pattern** is applied consistently across every
  persisted store (except 2.1, which should simply adopt it) — a real,
  deliberate guard against server/client render mismatches, not
  boilerplate to trim.
- **`usePayoutsStore`** is honestly modeled as a mock — comments say
  outright "does not move real money," and it zeroes the visible balance
  on request rather than computing anything that could be mistaken for
  real settlement logic. Matches AGENTS.md §8's instruction to model
  payment/settlement as backend-owned even in prototype form.

---

## 7. Suggested sequencing

1. **2.1 is done** — was the live bug, fixed first, ahead of everything
   else in this document.
2. **1.1 is done** — real seller identity on signup, every seller page
   scoped dynamically instead of hardcoded.
3. **Resolve the rest of section 1 before writing any backend schema** —
   specifically 1.2 (`Seller` as its own record), the backend-dependent
   half of 1.4 (real `(sellerId, buyerId)`-derived order history, which
   needs 1.3 first). The `useStoreProfileStore` follow-up is done.
4. **Section 4 items ride along with the backend migration itself** — not
   separate work, just don't port the client-generated-id scheme (4.2) or
   the fixture-number aggregates (4.3) as-is.
5. **Section 3 stays deferred** exactly as your own phase list already
   sequences it — this document doesn't argue for reordering that.
6. **Section 5 (cosmetic)** — whenever convenient, no urgency.
7. **Section 8 items are already done** — listed for the record, not as
   remaining work.
8. **Section 9 needs your input, not more auditing** — each item there is
   a product decision (build it, or delete the dead UI), not something to
   guess at.

---

## 8. Performance & reliability — resolved this pass

Found and fixed together, since #1 was a risk introduced by the product-
photo feature itself and the other three are what stops that class of
failure from ever reaching the user again.

### 8.1 ✅ Resolved — uploaded photos were stored uncompressed
Product photos and storefront logo/banner were stored as raw base64 —
routinely 3-8MB per phone photo, up to 4 photos per product. localStorage
caps out around 5-10MB **per origin, total**, shared across every
persisted store (cart, wishlist, orders, the whole catalog) — a single
product with max-size photos could have exceeded the entire quota and
broken every other store sharing it, not just uploads. Fixed by resizing
to 900px on the long edge and re-encoding as JPEG before anything gets
stored (`lib/utils/image-upload.ts`'s `compressImageFile`) — roughly a
10x reduction on a typical phone photo. *Commit: "Compress uploaded
photos before storing them."*

### 8.2 ✅ Resolved — a full localStorage quota would have crashed the app
Zustand's default storage adapter throws on quota-exceeded or a blocked
store (private browsing). Uncaught, mid-render, with zero error
boundaries anywhere (see 8.3) — that's a real path to a white screen over
something as small as one too many photos. Fixed with
`lib/utils/safe-storage.ts`, a wrapper that catches read/write failures
so a failed persist just doesn't survive a reload, rather than crashing
the page. Applied to all 10 persisted stores. *Commit: "Make every
persisted store survive a localStorage quota/corruption error."* Prototype-
phase safety net only — see 4.2/section 1 for the real fix (this data
shouldn't be in localStorage at all once a backend exists).

### 8.3 ✅ Resolved — zero error boundaries anywhere in the app
Confirmed via full search: no `error.tsx`, `global-error.tsx`, or
`loading.tsx` in `app/`. Any unhandled render error had nowhere to land —
likely a blank white screen, worst possible failure mode for a commerce
app mid-checkout or mid-payout. Fixed: `app/error.tsx` (route-level,
styled to match the existing `not-found.tsx`) and `app/global-error.tsx`
(root-layout-level fallback). *Commit: "Add app-wide error boundaries
(none existed before)."*

### 8.4 ✅ Resolved — hardcoded hex duplicating an existing design token
Five files hardcoded `bg-[#0B0B0B]` instead of the already-defined
`--color-gl-text` token (same value). Zero visual change, just means a
future palette tweak happens in one place instead of drifting across
five. *Commit: "Use the existing gl-text token instead of hardcoding its
hex value."* Not re-audited beyond this one duplicate — a full pass for
other hardcoded values wasn't done.

### 8.5 ✅ Resolved — an entire orphaned component
`app/(buyer)/product/[id]/ProductActions.tsx` (Add to cart / Checkout /
Request video call / WhatsApp-TikTok-Instagram buttons) was never
imported or rendered anywhere — `page.tsx` already fully reimplements the
same functionality inline, correctly. Deleted the dead file rather than
"fixing" buttons in code nothing runs. *Commit: "Remove orphaned
ProductActions.tsx and an unused variable."*

### 8.6 🟢 Not yet done — real image storage
8.1's fix reduces the risk, doesn't remove it. A determined seller
uploading many products with max-size photos could still eventually
approach the quota. Real fix stays what section 1/4.2 already say: images
belong in real object storage (S3-compatible / Cloudinary) with a CDN,
not localStorage, once a backend exists.

### 8.7 ✅ Resolved — five lists rendered unbounded
Found in the frontend-vs-market-players audit: the home page's full
catalog grid, search results, category pages, the seller's CRM customer
list, and the seller's own product list all rendered their entire array
at once. Harmless at ~13 fixture products; a real problem at the catalog
size this product is meant to reach. Fixed with `usePagedList` (20 per
page, "Load more") — shared hook, shared `LoadMoreButton`, and a shared
`PagedProductGrid` for the three buyer-facing pages. Deliberately simple
client-side slicing, not virtualization — real virtualization or
server-side paging only makes sense once a backend serves genuinely paged
data. *Commit: "Paginate every unbounded list render (20 per page, Load
more)."* Not covered by an automated test (hook testing needs
`@testing-library/react`, same gap as §10.1).

### 8.8 🟢 Not fixable yet — placeholder product photos
Outside photos a seller has uploaded since the photo feature shipped,
every product renders the woven-texture placeholder. Against Jumia /
TikTok Shop / Instagram Shopping — fundamentally visual-first — this is
the single biggest appearance gap. It's a content problem, not a code
one: the upload capability exists (see 8.1). It needs real seller
photos. Deliberately not "fixed" with stock imagery: that would
misrepresent what's actually being sold, and raises its own sourcing
problems.

### 8.9 🟢 Not fixable yet — `next/image` runs `unoptimized`
Most `<Image>` usages pass `unoptimized`, bypassing Next's resizing and
format conversion. Unavoidable while photos are base64 data URLs in
`localStorage` — nothing exists to optimize *to*. Resolves with 8.6 once
real image hosting exists, at which point the flag should come off.

### 8.10 ⚪ Checked, no action needed — typography
Audited because tallying font sizes showed ~600 usages at 9-12px. Checked
the surface that matters: `ProductCard`'s price renders at 15px bold and
the product name at 11.5px (two-line clamped), in line with compact
grid-card conventions on comparable apps. The very small text is mostly
seller-dashboard labels/metadata, where it's less of a problem. No
change made — "fixing" it without an identified problem risked a visual
regression for no gain. Worth a lighter design pass eventually; not a
defect.

---

## 9. UI completeness — buttons with no handler

Full-app sweep for `<button>` elements with no `onClick`. Five buttons
found (ProductActions.tsx's three are covered in 8.5, resolved by
deletion, not listed again here). All three remaining items below are
now resolved — two by explicit decision, one by a direction given.

### 9.1 ✅ Resolved — `/discover`'s fake engagement numbers
The "1.2k" likes / "86" comments next to Heart/Comment were hardcoded,
fabricated numbers — exactly the "unnecessary social gamification"
AGENTS.md §35 warns against. Removed them. Heart is now a genuinely
honest per-viewer toggle (makes no claim about anyone else's behavior);
Share reuses the real native-share pattern already built for the
storefront; Comment has no `onClick` — there's no comment system to
honestly back it, so it stays a plain icon rather than a dead button
pretending otherwise. *Commit: "Resolve all three ROADMAP.md §9 items —
real GPS location, two honest fixes."*

**Still open, deliberately not decided here:** whether `/discover`
becomes a real short-video feed or gets retired — that's a bigger product
call than the fake-numbers fix, and wasn't part of what was settled.

### 9.2 ✅ Resolved — home page's "Accra" button is now real GPS-based location
**Direction given:** automatic detection via GPS, reflecting that
delivery can't cover everywhere at once. Built exactly that:
`lib/mock-data/serviceAreas.ts` holds the real, grounded set of areas
(Accra, Tema, Kumasi, Tamale — the exact union already present across
every seller's `Store.deliveryAreas`, not an invented list), matched via
haversine distance with an 80km coverage radius. Outside that radius is
honestly shown as out-of-coverage, not silently snapped to the nearest
city anyway. `useLocationStore.ts` persists the result; denied/
unsupported/out-of-coverage GPS all fall back to a manual picker of the 4
known areas.

### 9.3 ✅ Resolved — analytics date-range dropdown
Converted to a plain label. Wiring up a real dropdown would have shown
the same numbers regardless of what's picked — `revenueGHS7Day` and
friends are static fixtures with no per-period data yet — so a label is
the honest version of what's actually there. Real period-switching can
come back once there's real timestamped order data to compute different
ranges from.

---

## 11. Rider (delivery) side — in progress

**Decisions (from the product owner):** follow the standards of dispatch
apps like Uber and Didi — riders go online/offline and receive *timed job
offers* they accept or decline, then follow a step-by-step trip flow;
cash-on-delivery gets real cash-handover tracking (a ledger of cash the
rider holds and owes back, kept separate from earnings); proof of delivery
is a customer OTP. The buyer side shows the rider, live trip status, ETA
and the OTP. AGENTS.md §4.4, §6 (Rider), §10 and §17 hold the spec.

**Build order:**
1. ✅ **Rider role and identity.** "Deliver" is a third mode at the role
   selector; a new phone gives a name, vehicle and area and gets a rider
   identity (`useRiderIdentityStore`, no demo rider). `/rider` (Jobs, empty
   for now) and `/rider/profile`. Everything rider-specific will be keyed
   by that id from the start. *Commit: "Add the rider role, identity and
   first screens."*
2. ✅ **Dispatch and trip flow.** Riders go online/offline and see the
   nearest open request in their area as a 30-second offer (accept /
   decline / expires). Accepting starts a trip: heading to pickup ->
   at pickup -> picked up/out for delivery -> at the customer -> delivered,
   where the last step needs the customer's 4-digit OTP (5 wrong tries lock
   it). A rider can report a failed delivery (seller unavailable at pickup;
   customer unavailable / wrong address / refused at the door). The
   **delivery record** (`lib/mock-data/deliveries.ts`, `useDeliveryStore`) is
   separate from the order; every status change goes through a checked
   action, and the order only carries the coarse status. New order statuses
   `ready_for_pickup` and `rider_assigned`. The seller's "Request delivery"
   button (now also on *Preparing* orders, so Direct MoMo orders can reach
   a rider) creates the offer instead of faking an instant rider
   (`requestDeliveryForGroup`). A failed delivery sends the order back to
   the seller's *Needs action* list to request again. The buyer's order
   page shows the rider, live status, a call button and the **delivery
   code**. `placeOrder` now records the buyer's phone and area on the
   order (first part of §1.3). Pages: `/rider` (Jobs), `/rider/active`.
   *Known limits:* trip distance/fee are a deterministic MOCK
   (`estimateTrip`); the drop-off is just an area, because checkout does
   not collect a real address or landmark yet; there is one shared
   "dispatch server" in the browser, so testing means switching phone
   numbers on one device.
3. ✅ **Cash ledger, earnings, history.** Checkout has a third payment
   option, **Cash on delivery** (no fee; the order is confirmed straight
   away). A COD delivery makes the rider collect the item total; when the
   OTP-confirmed delivery completes, that cash is recorded in the **cash
   ledger** (`useCashLedgerStore`): `held` -> `handover_pending` (the rider
   says they handed it over) -> `settled` (the receiving seller confirms on
   their Orders page — GrappStore on its fulfillment page). Each step checks
   who is acting. A rider holding GHS 500 or more unhanded cash can't
   accept new jobs (`CASH_HOLD_LIMIT_GHS`). Earnings (`lib/delivery/
   earnings.ts`) are the fees of completed deliveries minus cash-outs and
   are kept entirely separate from COD cash. New rider tabs: **History**
   (`/rider/history`) and **Earnings** (`/rider/earnings`: cash-out,
   today/7 days, cash you hold and the handover buttons). *Known limits:*
   cash-out doesn't move real money (same as seller payouts); the cash
   limit is a flat number; no dispute flow if a seller denies receiving
   handed-over cash; the platform's cut of delivery fees is not modeled.
   **Delivery address (added after step 3).** Checkout now has a
   *Delivery details* section: name, an optional GhanaPost GPS digital
   address (`GA-123-4567`; typed loosely and normalised) and a
   landmark/directions box — a digital address or a landmark is required.
   Pre-filled next time from what that phone used last
   (`useBuyerDetailsStore`, keyed by phone). It is saved on the order
   (`Order.deliveryDetails`), copied onto the delivery when a rider is
   requested, and shown to the rider only after they accept (with a Copy
   button for the digital address); the buyer sees it as "Delivering to" on
   the order page. Orders placed before this fall back to "call the
   customer". **Location pin:** checkout also has *Share my current location*
   (like sending your location on WhatsApp): a one-tap, high-accuracy GPS
   fix saved with the order as `DeliveryDetails.pin` and counted as enough
   on its own to deliver to. The rider sees "customer shared their
   location" and the Navigate button opens Google Maps directions straight
   to the pin. It is a snapshot — it's never pre-filled for the next order,
   and the screen warns to share it only while standing at the delivery
   address. It needs https (works on Vercel, not on a plain
   `http://192.168…` address). *Still open:* **live** location (the rider
   seeing the buyer move, the buyer watching the rider on a map) needs the
   backend; and a map to drop/adjust the pin by hand, for people ordering
   from somewhere other than where they want delivery.
4. ✅ **Buyer side.** The buyer's order page shows the rider, live trip
   status, a call button, the delivery code and the delivery details; it now
   also shows a **counting-down ETA** ("Estimated arrival in about N min",
   "Your rider has arrived", "Arriving any moment now"; computed from when
   the rider accepted plus the estimated trip, refreshed every 30s — an
   estimate, not live tracking) and, after delivery, a **1–5 star rating
   with an optional note** (`rateDelivery`: once per delivery, only the
   phone that placed the order, whole stars 1–5). Ratings feed the rider's
   running average (`RiderIdentity.rating` / `ratingCount`), shown on the
   rider's Jobs screen and per delivery in their History. *Still open:*
   true live tracking (rider's moving position on a map) and live location
   sharing need the backend; no dispute/report flow for a bad delivery; no
   seller-side view of ratings.

**Cancelling, returns and disputes (the last delivery gaps).**
- *Seller cancels a delivery* (`cancelDelivery`) while it's waiting for a
  rider or until the parcel is picked up; the order goes back to where it
  was and the seller can request again. *Rider hands a job back*
  (`releaseJob`) until they have the parcel: it goes out to other riders, not
  back to them. *Buyer cancels an order* (`cancelByBuyer`) — only cash on
  delivery orders that haven't been dispatched (nothing was paid, so
  nothing to refund); paid orders have to go through the seller until real
  refunds exist. New order status `cancelled`.
- *Parcel return.* A failure at the customer's door (unavailable / wrong
  address / refused) no longer ends the delivery: the rider is still holding
  the parcel (`returning`), takes it back, says so (`returned`), and the
  seller confirms it's physically back (`confirmParcelReceived`). A new
  request is blocked until then. A seller problem at pickup still ends it
  straight away (`failed`). The order stays "out for delivery" while the
  parcel is on its way back.
- *Cash disputes.* A seller can answer a handover with **I did not receive
  it** (`disputeReceived`): the entry becomes `disputed`, the rider is still
  responsible for that cash (it counts toward the GHS 500 limit) and can hand
  it over again. There is no staff resolution yet — that belongs with the
  GrappStore staff role.
- Also here: the *Show it again* / *Send the request again* recovery for
  skipped offers (see "Skipped offers" above).
- *Not modeled:* rider reliability penalties for handing jobs back, a seller
  cancelling a whole order, refunds for paid orders. (Pay for failed trips is
  now defined — see "Failed-delivery pay" below.)

**Delivery fees (who pays).** Decided by the payment mode: with the paid
opt-in, **Instant Confirm** (buyer already agrees to a service charge),
GRAPPlive covers delivery; with every **no-fee** option — Direct MoMo, cash on
delivery and GrappStore — the **buyer pays** the delivery fee
(`lib/mock-data/deliveryFees.ts`). Either way the rider is paid the same
delivery fee for the trip. Fees are per seller (each ships separately),
shown as a *Delivery* line on both checkouts and on the order page, recorded
on the order group (`deliveryFeeGHS`, `deliveryFeeChargedGHS`) and used as the
delivery's rider pay (`groupPayable` = items + the fee the buyer is charged;
`groupTotal` stays items-only, the seller's revenue). For **cash on delivery**
the rider collects items + delivery fee, keeps the fee out of that cash
(`feePaidInCash`, so it is earned but not paid out again) and the cash ledger
tracks only the items they owe the seller. GrappStore checkout now also has
the delivery-details form (it had none, so riders got no address); the form
is a shared hook + component used by both checkouts. *Assumptions to confirm:*
GrappStore counts as a "no-fee" mode, so its buyers pay delivery. *Not
modeled:* the fee itself is a MOCK (`estimateDeliveryFeeGHS`; real routing and
a fee schedule come with the backend); GRAPPlive's cut of the delivery fee;
settling the delivery fee between a seller and GRAPPlive when the buyer pays
it inside a Direct MoMo payment; refunding a delivery fee a buyer already
paid on a cancelled or failed order.

**Failed-delivery pay.** A single order that fails through no fault of the
rider pays them **half the delivery fee** (`FAILED_DELIVERY_FEE_SHARE`,
`earnedFeeGHS` in `lib/delivery/earnings.ts`): for a customer-side failure
(not there / wrong address / refused) once the parcel is back and the seller
has confirmed it; for a seller problem at pickup straight away. Nothing is
paid when the seller cancels or the rider hands the job back. A failed cash
on delivery order collected no cash, so its half fee is paid through earnings.
Shown in the rider's History ("half fee paid" / "half fee once the seller
confirms") and on the return screen. For **collective (batched) orders** the
rule applies per stop (each failed stop pays half, each delivered stop pays in
full) — built with scheduled delivery, next. *Not modeled:* who bears the cost
of a failed trip (the customer or the seller) — needs real payments.

**Scheduled delivery (the second delivery mode).** Left to the seller: on the
product form (new + edit) a seller can switch on *Deliver on a day the buyer
picks* (`CatalogProduct.scheduledDelivery`) for large or bulky items. If any
item from a seller in the cart has it on, checkout makes the buyer choose a
**day (from tomorrow, a week ahead) and a time window** (morning / afternoon /
evening) for that seller's part of the order (`DeliveryDayPicker`); the product
page says so up front. The day is saved on the order group
(`deliverySlot`) and copied onto the delivery (`slot`); everything else —
address, pin, OTP, cash on delivery, ratings — is unchanged. A scheduled
delivery is **not** a live 30-second offer: riders see it under *Scheduled
jobs you can claim* (`openScheduledFor`) and **claim** it ahead of time
(`claimScheduled`, no need to be online, same cash-limit rule), which moves it
to `scheduled` and the order to "rider assigned". Riders can claim **several
stops for the same day**; on the day they **start one stop at a time**
(`startScheduledStop`, only on the delivery day, only when no other delivery is
active), after which it is an ordinary trip. A rider can hand a claimed job
back and the seller can cancel it until it starts. **Pay is per stop** (a
delivered stop pays the full fee, a failed one half — the same rules as
single orders). The buyer's order page shows the delivery day and the booked
rider; the delivery code and countdown ETA appear once the rider sets off. The
seller's order list shows a "📅 Deliver …" line and the card shows scheduled
states. Day/window helpers live in `lib/mock-data/deliverySlots.ts`.
*Also fixed here:* checkout used to read the STATIC product fixtures, so a
product a seller created or edited (price, the new switch) never reached it;
it now reads the live catalog store. *Not built:* scheduled delivery on
GrappStore (its items are all same-day), a seller setting the days they can
deliver or a minimum lead time per product (it's always tomorrow onward),
real route planning across a rider's stops (they see a list; routing needs the
backend), a buyer changing the day after ordering, and a rider penalty for not
turning up on the day.

**The delivery side is feature-complete for the prototype.** What remains
is backend work (real accounts, shared dispatch across devices, live
tracking, real payouts/SMS), and the GrappStore staff role.

---

## 12. GrappStore staff role — delivery operations

Staff already had a passphrase screen (`/grappstore/staff-access`, NOT real
security), the fulfillment page and add-product, gated by the `grapplive_staff`
permission. New: an **Ops hub** at `/grappstore/ops` (linked from the GrappStore
account page) giving GRAPPlive support one view across every seller and rider
(AGENTS.md §4.5, §33). Three tabs:
- **Deliveries** — a board with filters (Needs attention / Open / In progress /
  Scheduled / All). "Needs attention" (`deliveryAttention`, thresholds in
  `ATTENTION`) flags a same-day request nobody accepted for 10 min, a scheduled
  job unclaimed on its day or never started, a rider stalled 60 min on the way
  to / at the seller, a parcel not brought back after 2 h, and a returned parcel
  the seller hasn't confirmed in 24 h. Each card expands to a **timeline** (who
  did what, from which state to which, with an optional reason) and the tools:
  *Send out again* / *Reassign to another rider* (`staffReassign` — not back to
  the same rider), *Cancel delivery* (`staffCancel`, restores the order so the
  seller can re-request) and *Confirm parcel received* on a seller's behalf
  (`staffConfirmParcelReceived`). Support can intervene until the parcel is
  picked up (`STAFF_CAN_INTERVENE`).
- **Cash** — cash that needs attention: disputes, cash held against a rider,
  handovers a seller left unanswered 48 h. Support resolves a dispute as *Cash
  was received* (settled) or *Hold rider responsible* (`rider_liable`: still
  counts toward the cash limit, the rider can't hand it over themselves) and
  records *Rider has repaid* (`staffResolveDispute`, `staffMarkRepaid`).
- **Riders** — everyone who signed up: status, area, trips, rating, cash held,
  current delivery; **suspend / reinstate** (`staffSetSuspended`): a suspended
  rider goes offline and can't go online, accept or claim; a delivery already
  in progress isn't taken away. Riders see a banner explaining it.
Every delivery change now records its **actor** (buyer / seller / rider /
staff) in `Delivery.history`, so the timeline shows who did what. All staff
actions refuse a non-staff session (`isStaffSession`), so the checks live in the
store, not only in the UI — but the staff role itself still comes from the
passphrase screen, so none of this is real access control until there's a
backend. *Not built:* an actual charge to a rider held liable (no payments),
making a seller whole when a rider is liable, notifications to the people
affected by a staff action, staff roles/permissions beyond all-or-nothing, an
audit log outside each delivery's own timeline, and the rest of §4.5 (users,
sellers, products, refunds, commissions, analytics).

*Proposal:* move these staff screens out of GrappStore into a separate staff app,
GrappDashboard. See §17.

---

## 13. Notifications

An in-app inbox for everyone, with a **bell** and unread count: on the buyer's
Home, the seller's Dashboard, the rider's Jobs screen and the staff Ops hub
(`/notifications` shows the inbox for the role you're using; staff have
`/grappstore/ops/notifications`). Tapping a notification marks it read and
opens the screen it's about; *Mark all read* clears them. Each person's inbox
is separate — recipients are keys (`buyer:<phone>`, `seller:<id>`,
`rider:<id>`, `staff`), so one phone in three roles has three inboxes, GrappStore's
orders and cash go to staff, and only the owner can mark theirs read. At most 100
are kept per person (`MAX_PER_RECIPIENT`).

How it works: instead of calling notify() from every action, ONE watcher
(`lib/notifications/wire.ts`, started once from the root layout by
`NotificationWiring`) watches the order, delivery, cash and rider stores and
tells the people a change concerns. That makes "who is told what" readable in one
file and catches every path, including staff actions. It ignores the initial load
from storage, so opening the app never replays old history. Who is told:
- **New delivery request** -> online, active riders in the pickup area (a
  scheduled job -> every active rider in the area); not riders who declined or
  were just taken off it.
- **Rider accepts / booked / sets off / arrives / delivers** -> buyer and seller
  (and the rider gets "Delivery complete — you earned GHS x").
- **Failed attempt, parcel returned / confirmed back, cancelled, handed back,
  reassigned by support** -> buyer, seller and the rider, as affected.
- **New order / payment confirmed / buyer cancels** -> seller (GrappStore: staff) /
  buyer.
- **Cash collected, handed over, settled, disputed, resolved, cash limit hit,
  rider held liable** -> rider, seller and staff, as affected.
- **Suspended / reinstated, new rating** -> the rider.
*Not built:* SMS / WhatsApp / push (the same watcher is where those would hang
once there's a backend — an in-app inbox only helps someone who has the app
open); reminders by the clock ("your scheduled delivery is tomorrow") — they need
something running on a timer; notification preferences / mute; grouping noisy
bursts; deleting a notification.

---

## 14. Cancelling, refunds and buyer disputes

Closes the biggest hole in the money flow. **No real money moves** — there is no
payment rail yet — so a refund is a RECORD of money owed to a buyer that its
owner marks as sent.
- **Cancelling.** The buyer can cancel any order until a rider is requested
  (`awaiting_confirmation`, `ready_to_pack`, `preparing`): `cancelByBuyer`. The
  seller can too, with a reason (out of stock / can't deliver there / buyer
  asked / other): `cancelBySeller`, a *Cancel this order* control under each
  seller order (GrappStore staff: on the fulfillment page; GrappStore orders
  can only be cancelled by staff). If a delivery is open, cancel that first.
- **Refunds** (`useRefundsStore`, `lib/mock-data/refunds.ts`). A cancelled order
  that was paid (anything but cash on delivery) creates a refund of everything
  the buyer paid (`groupPayable`: items + any delivery fee they were charged;
  the Instant Confirm service charge isn't refunded — it isn't on the order).
  **Who owes it follows who holds the money:** Direct MoMo -> the seller (the
  buyer paid them directly: *REFUND TO SEND* card on their Orders page, *I've
  sent the refund*); Instant Confirm and GrappStore -> GRAPPlive (the Disputes
  tab: *Mark as refunded*). Support can mark any refund sent (with a note), e.g.
  once a seller confirms. One refund per cancelled order / per dispute.
- **Buyer disputes** (`useDisputesStore`, `lib/mock-data/disputes.ts`). After
  delivery the buyer can *Report a problem* — not as described, wrong item,
  damaged, never arrived — with an optional note, once per order and within
  `DISPUTE_WINDOW_DAYS` (3) of the rider completing the delivery. The seller
  can respond once; **GRAPPlive staff decide**: refund (the full amount, or
  less — never more than the buyer paid) or reject, with a note both sides see.
  A refund decision creates a refund owed by the same rule as above. Staff see
  the evidence on the card: who delivered it and when, **using the customer's
  delivery code** (the strongest answer to "never arrived").
- **Screens.** Buyer order page: cancel (says who refunds and how much), refund
  status cards, *Report a problem*, dispute status with the outcome. Seller
  Orders: cancel, refunds to send, disputes to respond to. Staff Ops: new
  **Disputes** tab (disputes + refunds; late seller refunds and undecided
  disputes are flagged — `refundAttention`, `disputeAttention`).
- **Notifications** (all through the watcher in `lib/notifications/wire.ts`):
  cancellations (to the other side, with the reason), refund created / sent,
  dispute opened / answered / decided.
*Not built:* real refunds (needs the payments backend), photo or other evidence
from the buyer, returning the item, a buyer escalating a seller's silence, the
seller disputing support's decision, partial cancellation within an order,
refunding a delivery fee for a rider-side failure, and chargebacks.

---

## 15. Pricing (commissions, delivery share, Instant Confirm)

Every rate GRAPPlive charges is a **staff-editable setting**, not a constant in
code (`lib/mock-data/pricing.ts`, `usePricingStore`, edited on the staff Ops
page, **Pricing** tab). Bounds in `PRICING_LIMITS` reject a typo (8 instead of
0.08) rather than saving it. Changes apply to orders placed from then on.
Defaults are a starting point, not market-tested: seller commission 8% on
delivered orders only; 60 commission-free days for new sellers; GRAPPlive keeps
15% of each delivery fee (rider gets the rest); Instant Confirm charge GHS 2;
Instant Confirm covers delivery only when a seller's part of the order is at
least GHS 100 (below it the buyer pays delivery, per seller in a multi-seller
cart). The pure rules live in `lib/pricing/rules.ts`.
**Built (step 1):** the settings, the staff screen, and checkout/order
placement reading them (Instant Confirm charge + minimum).
**Built (step 2):** rider pay follows the delivery-fee split. The rider's share
(fee minus GRAPPlive's share) is fixed on the order group when it is placed
(`riderPayGHS`) and copied to the delivery, so a later settings change doesn't
rewrite it; older records without it pay the full fee (`riderPayFor`). Earnings,
the half-fee for failed trips, notifications and every rider screen use it.
Cash on delivery: the rider still keeps the whole fee from the cash they collect
(the seller is paid exactly the items), so GRAPPlive's share of that fee is held
by the rider and comes off their next cash-out; it carries over until earnings
cover it. Cash-out balances are rounded to the pesewa. *Open product decision:*
whether riders should instead hand GRAPPlive's share over in cash (a second
ledger entry) rather than have it netted off earnings.
**Built (step 3):** seller statements and payouts. When an order is delivered
it is stamped with `deliveredAt` and `commissionGHS` (the rate then in force, 0
inside a new seller's commission-free period — `joinedAt` is now recorded on the
seller identity — and 0 for GrappStore sales), so a later settings change never
rewrites it. The payouts page shows a statement (one line per delivered order)
and the balance is derived (`lib/pricing/statements.ts`): the carried balance
(the demo seller's fixture 341, zero for a new seller) plus the statement. Who
holds the buyer's money decides the direction: **Instant Confirm** — GRAPPlive
took the payment, so items minus commission is added to the seller's balance;
**Direct MoMo and cash on delivery** — the seller already has the money, so the
commission is owed to GRAPPlive and comes off the balance, carrying over (the
page says "You owe GRAPPlive…") until earnings cover it. An order with a refund
earns no commission and moves nothing. Orders delivered before this existed have
no stamp and don't appear. Requesting a payout takes everything available and
the statement keeps counting from zero. No real money moves yet.
*Open product decision:* whether a seller who owes commission should instead be
billed or asked to pay it in (rather than only netted off future payouts).
**Built (step 4):** a Revenue tab on the staff Ops page (7 days / 30 days /
all time), from `lib/pricing/revenue.ts`. It adds seller commission, GRAPPlive's
share of delivery fees the buyer paid for (fee minus the rider's pay), and the
Instant Confirm service charge, and subtracts the rider pay on deliveries
GRAPPlive covered (Instant Confirm over the minimum — the buyer pays nothing but
the rider is still paid). Only delivered orders count; refunded ones, GrappStore
sales and orders delivered before the stamps existed are left out. To make that
possible an order now records `placedAt` and the Instant Confirm charge the buyer
paid (once per checkout) when it is placed, so a later settings change never
rewrites past figures. The Instant Confirm charge is counted once per order that
has a delivered, unrefunded part, dated by its first delivery.
*Open product decision:* whether the Instant Confirm charge should be refunded
when an order is cancelled or refunded (today the refund covers the items and any
delivery fee the buyer was charged, not the service charge).
**§15 is now complete** in the prototype. The real payments, a backend and MoMo
rails are what turns these records into money moving.

---

## 16. Roadmap before the backend (temporary)

The order of work from here until the backend starts. It is deliberately
ordered: fix what could mislead a buyer about money first, settle anything that
shapes the database design early, and add no new packages. One patch per phase.
None of this is built yet; this section is the plan.

**Phase 1 — Buyer trust fixes at checkout** *(built; see the notes at the end of this phase)*
- The order confirmation page's total matches checkout (it shows items only today).
- Finish the Direct MoMo path: tell the buyer who to pay and let them confirm.
- Check delivery coverage before payment (the location store knows
  `outside_coverage`; checkout doesn't use it).
- Scroll to the first error (errors show at the top, the pay button is at the bottom).
- Add a Track order button and next steps per payment method on confirmation.
- Notices for removed items, missing stock and changed prices instead of
  silently dropping or repricing them.
- Say what protection each payment option gives; compare the costs side by side;
  add the "add GHS X more for free delivery" nudge.

*Phase 1 notes.* Built: the checkout is now titled "Checkout" and ordered items →
delivery → payment → totals → pay; the confirmation page shows the same total as
checkout (items, delivery, Instant Confirm fee), a "What happens next" box per
payment method and a Track your order button; checkout is blocked, with a notice,
until the buyer has a covered delivery area (use my location / choose an area) and
fixes any item that is gone, paused, out of stock or short of stock (Remove /
Change to N); a failed tap scrolls to the first thing to fix; each payment option
says what protects the buyer and what they would pay in total; "add GHS X more
for free delivery" shows per seller; the payment options are radios for screen
readers. Direct MoMo: the buyer's order page now says how much to pay and to whom,
has an "Ask for their number" WhatsApp button and an "I've paid" button; the seller
is notified and sees "Buyer says they've paid" before confirming. Pure rules are
in `lib/checkout/rules.ts`. *Not done:* a changed-price notice (the cart stores
no price to compare, so it needs a price snapshot in the cart first); the seller's
actual MoMo number is not shown (the prototype keeps it on the seller's own
device — it needs the backend); an automatic cancel when a Direct MoMo seller
never confirms.

**Phase 2 — Accessibility and home page** *(built; see the notes at the end of this phase)*
- Re-enable pinch zoom (`app/layout.tsx` disables it); 12px minimum text and 16px
  form inputs (iPhone Safari zooms into smaller fields once zoom is back).
- Fix contrast (muted grey on white is about 2.1:1; white on the orange buttons about
  3.45:1); focus styles, reduced motion, labels, and selected states for the payment options.
- Home page: a payment-protection line, an active-order shortcut, fewer banners.
  The empty live tiles and placeholder images stay until there is real content.

*Phase 2 notes.* Built: pinch zoom is back on and the browser theme colour is the
brand orange; about 760 uses of 8–11px text are now 12px (`text-xs`) across the app,
buyer, seller, rider and staff screens (checked for sideways overflow at 390px and
360px wide); the brand orange is `#D23F1B` (4.7:1 against white, was 3.45:1), the
amber text `#9E6010`, muted text `#767470` (4.7:1, was 2.1:1) and control borders
`#8D8B83` (3.4:1); a keyboard focus ring and a reduced-motion rule are in
`app/globals.css`; the delivery form has real labels; five icon-only buttons got
labels and the product page quantity buttons are bigger. Home: a line saying only
Instant Confirm has GRAPPlive hold the payment, an active-order shortcut with a
Track button, and GrappStore and GRAPP Verified in one row instead of two full
banners. The product page says delivery is free over the minimum with Instant
Confirm. *Correction to the earlier review:* form inputs were already forced to
16px in `globals.css`, so iPhone Safari does not zoom into them. *Not done:* the
Today's Market banner and the grey live tiles were placeholders (both removed in phase 7v); images are still placeholders; labels were added to the delivery form only, other
forms were not audited; the other small tap targets (cart buttons and similar) are
unchanged; there was no screen-reader test.

**Phase 3 — The never-delete rule for orders** *(built; see the notes at the end of this phase)*
- Orders, requests and sales entries are cancelled, voided or marked not
  fulfilled, never deleted; a mistake is fixed with a correcting entry.
- Each change records who did it, when (a real timestamp) and why (order history
  only keeps display labels like "Cancelled by the buyer" today).
- Only staff can void a completed order. Done before the payout work because it
  shapes the database design and reconciliation.

*Phase 3 notes.* Built: every order history entry now records what happened, when
(a real time, `at`), who did it (`by`: buyer, seller, rider, staff or system) and,
where it matters, why (`reason`). The old code stamped every entry with the fixed
text "Just now", so the timeline never showed a real time; new entries are
formatted from `at`. Entries written before this keep their label and show "Unknown"
as the actor. History is append-only (tested). Staff can **void a delivered order**
(`voidGroup`, staff only, a reason of at least 3 characters, once, delivered orders
only; earlier orders are cancelled instead): the order and its history stay, it is
marked voided, it stops counting toward the seller's statement, commission and
payout and GRAPPlive's revenue, a paid order gets a refund (source
`voided_by_staff`; cash on delivery gets none), and the buyer and seller are told
with the reason. The staff Ops page has a new **Orders** tab (search by order
number, seller or buyer phone; each order's history with who/when/why; the Void
control); its tab row now scrolls sideways. A test fails if a delete-style action
(`delete`, `remove`, `clear`, `purge`, ...) is ever added to the orders, deliveries,
refunds, disputes, cash ledger, payouts or rider stores. *Not done:* products can
still be deleted from the catalogue (`deleteProduct`; orders keep their own item
snapshots so past orders are unaffected, but the rule says they should be archived
instead); requests and the sales book don't exist yet so the rule isn't applied to
them; delivery-step actors come from who is signed in on the device when the code
doing it doesn't know, which is right in the prototype but a backend should record
the authenticated user; the Orders tab shows the latest 40, with search for the rest.

**Phase 4 — Payout hold and reviews** *(built; see the notes at the end of this phase)*
- A 3-day hold on seller payouts after delivery (a staff-editable pricing
  setting), with Pending and Available shown separately on the payouts page.
- After delivery the buyer is asked if they are happy; a yes releases the payout early.
- Reviews only from delivered orders.

*Phase 4 notes.* Built: `payoutHoldDays` is a staff-editable pricing setting (default
3; 0 = no hold). When an order is delivered it is stamped with `payoutReleaseAt`
(delivery plus the days then in force), so a later change doesn't move it. Only an
Instant Confirm credit is held; commission owed to GRAPPlive (Direct MoMo and cash
on delivery) comes off straight away. The buyer's order page now asks "Happy with
your order?": a yes sets `buyerSatisfiedAt` and releases that sale's money at once
(read as "even within 24 hours": there is no minimum wait; add one if wanted). An
open dispute keeps the money held even after the hold ends. The seller's payouts
page shows Available and Pending separately ("GHS X on hold, the next released on
..."), each statement line says "held until ..." or "held while a problem is looked
into", and requesting a payout takes only what is released, worked out at the moment
of the tap. Orders delivered before this existed are not held. Reviews:
`useReviewsStore` only accepts a review from the buyer of a DELIVERED, un-voided
order, for an item in it, once per item (1–5 stars, optional text up to 500
characters, shown as "Efua A."); reviews are never edited or deleted. The buyer
order page has a "Rate what you bought" card; the product page shows these reviews
first, marked verified, and counts them in the rating bars. The seller is notified
when the buyer says they're happy. *Not done:* a shorter hold for verified sellers
(there is no seller verification until phase 5, so every seller has the same hold);
a reminder to the buyer if they don't answer (the money is simply released when the
hold ends); the seller storefront's Reviews tab and a seller rating don't use real
reviews yet; no seller reply to a review and no way to report one.

**Phase 5 — Seller onboarding and trust** *(built in three patches: 5a onboarding, 5b trust, 5c store tools)*
- Commission note at signup, the light "what best describes you?" question,
  a get-started checklist, and the MoMo number asked for before the first payout.
- Seller performance score; verification tiers (phone, ID, optional business
  registration) with a review queue for staff; low-stock alerts, holiday mode, simple discounts.

*Phase 5a notes (onboarding).* Built: the shop-name screen now has a real label, the
commission said plainly from the live settings ("No commission for your first 60 days,
then 8% on delivered orders. You only pay when you sell."), and the one-question
"What best describes you?" (a shop or business / an individual seller / a reseller or
creator), required, stored as `sellerType` on the seller identity. It is a hint only
and changes no money rule. A new seller's dashboard has a "Get started" checklist (add
your first product, add your MoMo number, schedule a live session; a shop that has
already gone live isn't asked) that disappears when all three are done. The MoMo number
is asked for at the first payout, not at signup: with money available and no number,
Request payout is disabled and an "Add MoMo number" prompt opens the field. *Also
fixed:* the dashboard showed the demo shop's sample numbers ("Ama's Fashion House",
GHS 234 today, a past live session with 486 viewers) to every seller, so a brand-new
shop opened on someone else's sales; it now works out attention items, today's sales and
today's orders from the seller's own orders and hides "Last live session" until there is
one (the demo shop keeps its sample numbers). Logic is in `lib/seller/onboarding.ts` and
`lib/seller/dashboard.ts`. *Not done:* the seller type isn't used yet (5b will use it to
suggest which verification step to offer first) and there is no screen to change it;
other seller pages may still show the demo shop's sample data to every seller
(analytics was one; fixed in 7t); "today's sales" leaves out orders placed before placement times were recorded.

*Phase 5b notes (trust).* Built: **verification in three levels** — phone verified
(everyone, from the OTP), **ID verified** (a Ghana Card, driver's licence or passport
checked by staff) and **Business registered** (optional; needs ID first; the seller
page recommends it for the "shop or business" type). A seller asks from a new
"Get verified" page (`/verification`), staff decide from a new **Verification** tab on
the Ops page (approve, or reject with a reason; staff only), and each side is notified
(staff when a request arrives, the seller on the decision with the reason). Requests are
never deleted: a rejected one stays on record and the seller sends a new one. Only the
last four characters of the ID number are kept. **Paid sooner:** a staff-editable
`verifiedPayoutHoldDays` (default 1, against 3) is used when an order is delivered to a
seller whose ID is verified. **A real badge:** "ID verified" and "Business registered"
show on the buyer seller page and as an icon on the product page's seller card — that
icon used to appear next to every seller whether or not they were verified. **Shop
health** (`lib/seller/performance.ts`) is a 0–100 score on the dashboard once a shop has
5 finished orders: completion (40 points: delivered out of delivered plus cancelled by the
seller; buyer cancellations, failed deliveries and voided orders are left out), problems
upheld by staff per delivered order (25), average of verified buyer reviews once there
are 3 (25) and hours to get an order ready for the rider (10, from recorded times);
parts with too little data are left out and the rest share the 100. 85 and over is
Great, 70 to 84 Good, below that Needs attention, with one tip for the weakest part.
*Not done:* the photo of the ID and a selfie (they need secure storage, so they come
with the backend; staff review the typed details for now); an automatic ID check
through a provider; expiry and re-verification; business registration is checked by
hand; a "Top seller" badge from the score and showing the score to buyers; the sample
sellers aren't verified, so none shows a badge until staff verify them.

*Phase 5c notes (store tools).* Built: **stock now follows orders** — placing an order
lowers a product's stock, cancelling one (by the buyer or the seller) puts it back,
never below zero, and a live product that reaches 0 flips to out of stock. Before this
nothing ever lowered stock, so checkout's "only N left" check could be passed
indefinitely. **Low-stock alerts:** the seller is notified when stock falls to 3 or
fewer ("Running low") and again at 0 ("Out of stock"); the dashboard has a "Running low"
card and the products list shows a "Low" badge. **Holiday mode** (`/storefront/holiday`,
a card on the dashboard): optional return date, which reopens the shop by itself on that
day, or the seller reopens it. A shop on holiday shows a banner on its page and its
product pages, buyers can't add to the cart or check out (checkout flags it with a
Remove button), and orders already placed carry on. **Simple sales:** on the product
edit page the seller picks 10/20/30/50% (5–70% allowed) for 1, 3, 7 or 14 days (up to 30);
the percentage comes off today's price, buyers see the old price crossed out, the price
field is locked while it runs, and it ends by itself (`ShopTimers`, checked on opening and
every minute) or when the seller ends it, restoring exactly the previous prices. The
products list shows the "-20%" badge. Rules are in `lib/seller/storeTools.ts`. *Not
done:* stock is per product, not per colour; it is taken when an order is placed, so an
unconfirmed Direct MoMo order holds stock until it is cancelled (there is no automatic
cancel yet); a refund after delivery doesn't restock; the low-stock level is fixed at 3;
holiday mode doesn't stop `placeOrder` itself (the screens and checkout do) or pause
live sessions; one sale per product, no sale scheduled for later and no shop-wide
campaigns; the seller dashboard now has several cards and could use grouping.

**Phase 6 — Seller tools for sales outside the app** *(built in two patches: 6a sales book, 6b shop links)*
- ✅ 6a: a sales book with stock that follows sales, offline entry, and a daily close.
- ✅ 6b: a shop handle field on the seller record, link previews, and source tags for sample sellers (the QR code is waiting for a go-ahead).

*Phase 6a notes (sales book).* Built: **`/sales`** (a card on the dashboard) is where a
seller writes down sales made outside the app, in person or on WhatsApp, Instagram or
TikTok. Fast entry: tap items from the shop's list (its products, plus **quick items**,
things sold in the shop but not online, which live only in the sales book so buyers
never see them; `/sales/items` re-prices, restocks and retires them), pick cash, MoMo or
other and where it was sold, save. The price can be changed per line (haggling); the list
price is kept and "price cuts" show in the summary. **Stock follows sales** with the same
rule as orders: it never goes below zero, a sale is never blocked when the record says 0
("stock was lower than sold" is shown), and each line remembers what it really took so a
void or correction puts back exactly that. **A day** runs from open until closed (not by
calendar date; a day still open from an earlier date shows a reminder). It starts with
the cash in the till (by default what was counted at the last close). **Closing:** count
the cash (one total), the difference must have a note, and the summary is frozen: total
sales, app orders delivered against the sales book (split by where it was sold), top
items, price cuts, cash expected (float + cash sales) against counted. MoMo is shown as a
total to compare with the MoMo statement; cash-on-delivery handovers from riders are
shown on their own line and are not counted in the till. App orders count on the day
they are delivered, from the previous close, so nothing delivered overnight is lost.
**Never delete:** a same-day mistake is voided (who, when, why; an attendant can void only
their own); a mistake on a closed day is corrected by the owner with a new entry in
today's book that cancels the sale and restores its stock, with an optional "record the
right sale" linked to it. The original entry and the closed day's figures are never
touched, the day's report lists "Corrected later", and corrections stay out of the later
day's sales and till unless the owner says cash really went back. **Owner and
attendants:** they share the shop's phone. The owner sets their own PIN and adds
attendants with 4-digit PINs (`/sales/team`); "Recording as ... Switch" asks for the PIN;
5 wrong tries lock that PIN for 5 minutes. An attendant can record sales, add quick items,
void their own entries and close the day; every other seller screen sends them back to
the sales book (in `useRequireAuth`), and they stay locked in after a reload. Past days,
reports and the team are the owner's. Removing an attendant disables them; nothing is
deleted. Entries have random ids (two phones can't clash), a device id, entered-at and
sold-at times and a "saved on this phone" tag. Rules are in `lib/sales/`. Walked in a
browser as owner and attendant, plus a smoke test of the main screens for every role.
*Not done:* nothing uploads, because there is no server; entries wait as "saved on this
phone" (`markSynced` is ready for an adapter), and the app itself can't open with no
signal until there is a service worker (entry works offline once it is open). Each phone
keeps its own data, so an attendant on their own phone can't reach the owner's book until
the backend; the PIN is a lock for a shared phone, not security (it is a salted hash, not
cryptographic, and signing in as the owner with the fake code removes it). Shared screens
such as notifications aren't locked for attendants. No "on credit" sales, no link to the
Customers list, no receipts. Cash is counted as one total (no notes and coins) and the
attendant sees the expected cash before counting. A sale's time can't be set on screen
(the field exists for entries written later). A quick item's stock can't be turned off
once counted. A correction needs a day to be open. (Handles, link previews and source tags
were built next, as 6b.)

*Phase 6b notes (shop links).* Built: a **shop handle** on the seller record (`handle`,
plus `handleHistory`): unique, 3 to 30 lowercase letters, numbers and hyphens, with
reserved words blocked (route names, official-sounding words, and anything containing
"grapplive" or "grappstore"). The seller picks it on **`/storefront/share`** (a "Shop link
and orders by source" button on My storefront), offered from their shop name; the sample
sellers already have theirs (`ama-fashion-house`, `adjoa-beauty`, `kojo-electronics`).
The link is **`/s/<handle>`**. A sample seller's handle redirects on the server (307) to
`/seller/<id>`, which is what link previews follow; any other handle is looked up in the
browser. **Changing a handle** keeps the old one as a redirect and nobody else can take
it (the seller can take it back); 3 changes in 30 days; owner only, so an attendant is
locked out. **Link previews:** Open Graph and Twitter tags plus a 1200x630 picture drawn
by Next's built-in `next/og` (no package) for the sample sellers' shop pages and product
pages (name, price, where it delivers); any other link gets the general GRAPPlive card.
`metadataBase` comes from `NEXT_PUBLIC_SITE_URL`, else Vercel's own address. **Source
tags:** `?ref=whatsapp|instagram|tiktok|facebook` (short forms like `ig` work, another
plain word counts as "other", junk is ignored), kept through the `/s/` redirect. A shop or
product page remembers the tag on the buyer's device (last tagged visit per shop, good for
7 days); an order from that shop then carries it (`referredBy` on the order group), and
the seller sees **orders by source** on the share screen (cancelled and voided left out;
no tag counts as "direct"), with one copyable link per platform. Walked in a browser as a
buyer, the seller, an attendant and a brand-new seller, and from a second "device".
*Not done:* a **QR code** (it needs a package; the smallest candidate is `uqr`, about
79 KB unpacked with no dependencies; waiting for a go-ahead before adding it). A handle a
seller chose on their own phone is only known to that phone (the server can't know it
yet), and a brand-new seller's public shop page doesn't exist yet, so their link ends at
"Seller not found" until sellers live on a server. Previews exist only for the sample
sellers and products. The tag is remembered on the buyer's device, so orders are credited
correctly in this one-browser prototype but need the backend to work across phones. Only
orders are counted by source (not visits), the last tagged visit wins, and there is no
UTM support. Live-session links aren't tagged or previewed. The sales book's "where it was
sold" (6a) and these app-order sources are separate numbers.

**Phase 7 — Riders and Ops** *(in three patches: 7a map links, 7b rider ID review, 7c status and ETA text; 7d is a polish patch that was done between 7a and 7b)*
- ✅ 7a: Waze and Apple Maps links next to Google Maps.
- ✅ 7b: rider ID photo upload with staff review.
- ✅ 7c: status and ETA text only (no live map yet).
- ✅ 7d: polish found by walking the app on a phone (font, price row, labelled tab bars, code screen).
- ✅ 7e: two-tone tab bar icons and a soft pill behind the current tab.
- ✅ 7f: sign-in and code screens laid out like the big shopping apps (logo, big heading, big field and button).
- ✅ 7g: the sign-in page rebuilt piece by piece after the reference shop app (language chip, close, OTP/Password switch, Remember Me, Sign up link, support line).
- ✅ 7h: Feed v1 on Discover: scheduled lives, 24-hour drops and links to sellers' own posts, all without hosting video.
- ✅ 7i: even, lighter product cards (fixed rows so every card in a row is the same height, square photo for sellers, taller photo and a thin border for GrappStore).
- ✅ 7j: Home header after Taobao: an orange header stuck to the top (location, category tabs, search bar) with the page scrolling under it.
- ✅ 7k: Categories page as two panes: a rail of main categories on the left, the picked one's sub-categories as round tiles on the right, products underneath.
- ✅ 7l: Sub-category tiles now filter: products can carry a `subcategory`, and a tile opens `/category/<main>?sub=<slug>` showing just that sub-category.
- ✅ 7m: Sellers pick a sub-category when they add or edit a product, so real listings appear under the Categories tiles.
- ✅ 7n: Buyer pages now show seller-added products: Home, Categories and the category page read the live product store (live products only); saved sample products get their sub-category filled in.
- ✅ 7o: Sales book: a note when the cash a day starts with differs from what the last close counted, on the start card and in the day's report.
- ✅ 7p: Dashboard cards are now Storefront, Back office and Promote. Back office and Promote are tool lists, and the shop link page shows a QR code.
- ✅ 7q: Promote gets a Status poster (a product picture with price and QR code) and Share a customer review (a good review as a picture), shared through the phone's share sheet.
- ✅ 7r: product feeds as two staggered columns after Taobao (each card's photo has its own height; Home, Categories, category pages, search, wishlist, seller pages, GrappStore).
- ✅ 7s: Home search bar with Taobao's icons (scan, camera, microphone, search); real voice search where the browser has it.
- ✅ 7t: Analytics shows the seller's own last 7 days from their delivered orders and sales book, not the demo shop's sample numbers.
- ✅ 7u: Buyers see a seller's current WhatsApp and social details from the seller's own record, not a copy on a product.
- ✅ 7v: Home cards after Taobao: Live, 24-hour drops and Sellers showing products (two small cards each), a row of shortcut icons under them, and Today's Market removed.
- ✅ 7w: A seller's own storefront shows real buyer reviews and a rating worked out from them, not only the sample shop's sample ones.
- ✅ 7x: shortcut icons on Home (Reels, Categories, Track orders, Messages, Customer service, Payments) and GrappStore and GRAPP Verified as one card.
- ✅ 7y: Make an Offer (blueprint Figure 1, left): buyers offer a lower price, sellers accept, counter or decline, and the buyer checks out at the agreed price.
- ✅ 7z: Checkout follows the blueprint's Figure 1 (right): agreed-price saving, GhanaPostGPS copy, MoMo network choice, a pay button that names the method, and Soon rows for Pay For Me and voice directions.
- ✅ 7aa: Price offers send notifications: the seller hears about a new offer or an accepted counter, the buyer hears about an accept, counter or decline.
- ✅ 7-B1: "Start shopping" block under the empty cart, empty checkout and empty wishlist (trust strip, products open to offers, trending, category chips, sign-in card for visitors).
- ✅ 7-B2: The cart page shows each item's photo (a link to the product) and a "You may also like" section under the total.
- ✅ 7-B3: The wishlist shows live seller products (it read only the built-in samples); checkout's order summary shows product photos.
- ✅ 7-B4: Rider Jobs screen after the blueprint mockup: area and online switch on top, verified-rider card, today's earnings and deliveries cards, and a clearer delivery request card with a countdown ring.
- ✅ 7-B5: Rider Active job screen after the blueprint mockup: job number and status chip, route card, Order & Handover card, four-box buyer code and slide-to-complete.
- ✅ 7-B6: Rider Earnings tab becomes the Wallet after the blueprint mockup: balance card, pending delivery and cash to hand over, and a transaction history.
- ✅ 7-B7: Rider Profile becomes Account & Profile after the blueprint mockup: verified header, a delivery record from the rider's own trips, bonus quest "Soon", and an emergency call.
- ✅ 7-B8: Rider onboarding after the blueprint mockup: the setup form, ID photo tiles, an ID-under-review banner with a getting-started checklist, and where requests are.
- ✅ 7-B9: Rider private details, security first: vehicle plate, MoMo payout number and guarantor, kept apart, masked, staff-only where needed, with a 24-hour cash-out wait after a payout number change.
- ✅ 7-B10: Guarantor details are opened only through a logged "Show" button; the rider sees who looked and is told each time.
- ✅ 7-B11: Rider Active and History screens filled in: a real empty state with today's numbers, where requests are and how a delivery works; History with a summary, filters and tap-to-open cards.
- ✅ 7-B12: Rider Call and Message bar on the Active screen: calls the seller before pickup and the buyer after, with fixed quick updates (not chat), numbers never printed.
- ✅ 7-B13: Handover safeguards: a pickup code the seller gives the rider, and a wait plus call attempts before "customer not available".
- ✅ 7-B14: The rider can rate the buyer after a delivery (stars and listed reasons, once, within 24 hours); riders see a buyer average on the request, buyers see their own.
- ✅ 7-B15: Testing shortcut (off unless the build sets NEXT_PUBLIC_DEMO_TOOLS=true): approve your own rider ID so one person can test the rider app alone.
- ✅ 7-B16: Input hardening from a full audit: carts, catalog and checkout now refuse bad numbers (NaN, negative, fractional, huge); product forms say what is wrong.
- ✅ 7-B17: Rule fixes from the audit (raw <a>, text under 12px, noopener, manifest colour) and a test that keeps them fixed.
- ✅ 7-B18: Money audit: exact pesewa rounding (the old rounding was one pesewa off about 1 time in 400), exact totals, one display format, and tests against integer arithmetic.
- ✅ 7-B19: Rider cash limit and checkout subtotals are rounded before being compared; delivery can no longer be requested for a cancelled, delivered or unconfirmed order.
- ✅ 7-B20: After a failed delivery, once the parcel is with the seller, the buyer or seller can cancel; the cancelled message says who cancelled and what comes back.
- ✅ 7-B21: Sales book: one replacement per corrected sale, the till counts cash paid for a replacement, and amounts have upper limits.
- ✅ 7-B22: A warning appears when a change cannot be saved on the device.
- ✅ 7-B23: "How do you sell?" with four choices, including a walk-in shop; changeable in Back office.
- ✅ 7-B24: The walk-in shop's till: its own home, tap-to-order selling, change, e-receipts and a ready list of items.
- ✅ 7-B25: Money out, customers and owing for the walk-in till.
- ✅ 7-B26: Nearby orders on foot or by bicycle for the walk-in till.
- ✅ 7-B27: A walk-in shop's item list no longer links to the online Products pages.
- ✅ 7-B28: The walk-in shop can switch to buying, and its More page shows only attendants and how you sell.
- ✅ 7-B29: "To deliver" takes a pasted message or a voice note; attendant flow fixes on the walk-in till.
- ✅ 7-B30: A simpler attendants screen for the walk-in shop; receipts name who served and the buyer.
- ✅ 7-B31: Two seller choices; attendant receipts and items for the owner to accept; calmer delivery flow; reports and a cash count at handover.
- ✅ 7-B32a: The walk-in shop's till opens and sells with data off.
- ✅ 7-B32b: Credit switch, approved customers with limits, pay-by date and a WhatsApp balance message.
- ✅ 7-B32c: MoMo references, shop alerts for the owner, order again, and only the owner voids credit sales.
- ✅ 7-B33: Restock, cost price and profit.
- ✅ 7-B34: Receipt on screen after each sale, a table of all sales, no pink, and clearer offline status.
- ✅ 7-B35: Reports as cards, with sale-by-sale detail, items, debts, money and a WhatsApp summary.
- ✅ 7-B36: Backup and restore, and stock that was damaged, expired or used.
- ✅ 7-B37: Item photos, an offer picture for WhatsApp Status, invites and referral records for the shop.
- ✅ 7-B38: Up to three products on the online seller's poster, and a shop message for customers to pass on.
- ✅ 7-B39: The shop and online selling keep separate sales books on one account.
- ✅ 7-B40: A shop/online switch on the home screen, a Settings screen and real QR scanning.
- ✅ 7-B41: General settings and dark mode (the default).
- ✅ 7-B42: The shop/online switch shows only for accounts that have both.
- ✅ 7-B43: Fixes: app icons, the installed app opens into the shop with no data, photo search hidden.
- ✅ 7-D1: GrappDashboard stage 1 (staff only): the nine Ops boards moved to `/grappdashboard` with a side menu, its own staff sign-in and auto sign-out; the old addresses redirect; the staff links left the shopper's Account page.
- ✅ 7-D2: GrappDashboard support desk: find a customer or order, a problem queue (longest waiting first), and one read-only order screen.
- ✅ 7-D20: GrappDashboard cancel and correct live orders (support lead and admin).
  - Gaps to revisit: Audit log and Staff screens still don't use the database; no selfie-match or reshoot request; phone and iPad sizes unchecked; escalations, product checks and other screens are saved per browser and ignore roles; no reset for a staff password.
- ✅ 7-D19: GrappDashboard Account safety: pending deletions and frozen accounts; keep, freeze and unfreeze.
- ✅ 7-D18: GrappDashboard sign-in with staff accounts (password and authenticator code), server sessions and audit rows, when a database is set up.
- ✅ 7-D17: GrappDashboard Product checks (saved in this browser) and more proposed staff roles.
- ✅ 7-D16: GrappDashboard: a live order opens on its own screen on phones and upright tablets.
- ✅ 7-D15: GrappDashboard Reassign: take a job back from a rider before pickup so another rider can accept it.
- ✅ 7-D14: GrappDashboard Escalate to lead (saved in this browser) and Message buyer on WhatsApp.
- ✅ 7-D13: GrappDashboard hides the sample orders once connected to the database and counts stuck orders in the queue filters.
- ✅ 7-D12: GrappDashboard shows database orders in the Work queue, search and Customers, with time limits for stuck orders and a 30 second refresh.
- ✅ 7-D11: GrappDashboard front end: Partners screen (no partners yet), coloured queue tags, order total and refund line.
- ✅ 7-D10: GrappDashboard Online orders: read only from the shared database through /staff/v1/orders, on a developer computer only until real staff sign-in exists.
- ✅ 7-D9: GrappDashboard order panel: decide disputes, mark refunds and settle cash problems in place.
- ✅ 7-D8: GrappDashboard Customers also lists guest buyers by their checkout name.
- ✅ 7-D7: GrappDashboard Admin section: Staff and roles (planned roles, read only) and an Audit log of staff actions saved in this browser.
- ✅ 7-D6: GrappDashboard Customers page: buyers by phone, their orders and totals.
- ✅ 7-D4: GrappDashboard work queue restyled to the owner's sketch: light theme, filters, order panel with timeline and actions.
- ✅ 7-D3: GrappDashboard two-panel support screen on wide tablets and computers: list on the left, chosen order on the right.

*Phase 7a notes (map links).* Built: on a rider's active job, the pickup and the drop-off
each get a "Navigate with" row: **Google Maps and Waze for everyone, and Apple Maps only
on Apple devices** (iPhone, iPad, Mac), because an Apple Maps link does nothing useful on
Android or Windows. The links are plain links built in `lib/maps/links.ts` (no package, no
key). The customer's exact pin is used when they shared one; otherwise a search by
landmark and area, and by shop name and area for the pickup, always narrowed to Ghana. The
Google links are the same as before. Each button is at least 40 px tall. Also fixed: a
delivery whose `pin` was `null` (stored data can hold that) crashed the rider's job screen;
a missing pin of either kind is now treated as "no pin". Walked in a browser as a rider on
desktop, an iPhone and an Android phone. *Not done:* no in-app map, no live tracking, no
choice remembered ("always open Waze"); the pickup is found by search because sellers have
no saved pin yet (a pin for a shop is on the revisit list); on a phone with no map app the
link opens the web version.

*Phase 7b notes (rider ID check).* Built: a rider **can't go online, accept a job or claim a
scheduled job until staff have approved their ID** (`useRiderStore.setOnline`,
`useDeliveryStore.acceptOffer` and `claimScheduled`, which return `id_not_verified`; a rider
who was already online is shown as offline). The rider applies on **`/rider/verify`** (a
banner on the home screen and a row on the profile lead there): kind of ID (Ghana Card,
driver's licence, passport or voter ID), the name as on the ID, the last 4 characters, a
photo of the ID and a selfie, each shrunk in the browser to about 100-450 KB. Staff review in
**Ops, "Rider IDs"** (a count on the tab): the typed details beside the rider's profile name
(with a hint when the two names look different), both photos, approve or reject (a reason is
required). A rejected rider sees the reason and applies again. **The photos are removed once
staff decide** (on approval; on rejection, as soon as the rider applies again) and the record
says so; the decision, who, when and why stay for good (the one deliberate exception to "nothing
is deleted", because the photos are personal data). Buyers see **"ID verified"** next to the
rider's name on their order. If the browser's storage is full the rider is told, and nothing
is half-saved. Only the rider can apply, only staff can decide, and the stores check this.
Walked in a browser as a rider, staff, the rider again, staff again and a buyer. *Not done:*
the photos live only in the browser that took them, so staff can only review them on that
same browser until there is a server; real ID checks (Ghana Card and a selfie through a
provider) wait for the backend; the name hint is simple, not a match. Nothing is checked about
the ID number beyond its last 4 characters. The "ID verified" tag is on the buyer's order only
(not yet on the seller's screens or the job offer). No expiry or re-check, no vehicle papers,
no limit on how many times a rider can apply again. Because the photos are removed after a
decision, a decision can't be re-checked against them later.

*Phase 7c notes (status and ETA text).* Built: one place (`lib/delivery/statusText.ts`)
writes the words for where a delivery is, when it should arrive and when it last changed, so a
buyer, a seller and Ops staff read the same facts in wording that suits each. The buyer's
labels are unchanged; the seller gets their own end of the story ("Rider is on the way to
collect it", "On the way to the customer", not "On the way to you"); staff get the short Ops
names. The estimate **counts down from the moment the rider set off** ("Estimated arrival in
about 18 min" for the buyer, "About 18 min until it reaches the customer" for the seller,
"ETA in about 18 min" for staff), says "Arriving any moment now" for 10 minutes, and then
**says plainly that it is late** ("Taking longer than expected (25 min past the estimate). You
can call your rider.") instead of "any moment now" for ever. A rider on a job with **no status
change for 30 minutes** gets "No update for 30 min", worded for each reader, and every delivery
with a rider shows **"Updated N min ago"** (the time of its last status change). It appears on
the buyer's tracking card, the seller's and GrappStore's delivery cards, and the Ops delivery
rows (late and quiet ones in amber). There is no map and no live location: the text only says
what the times show, and "updated" means the last status change, not where the rider is.
Walked in a browser as a buyer, a seller and staff. *Not done:* an order the seller delivers
themselves (no rider) still shows the old fixed "ETA 25 min", because order history only holds
display text such as "Today, 9:00 AM" and not a real time; the 10 and 30 minute limits are
fixed numbers; nobody is messaged when a delivery runs late; Ops has no new "late" attention
rule (only the existing ones); the buyer's home screen order card is unchanged; and without live
location nothing can say "your rider is 2 km away".

*Phase 7d notes (phone polish).* Found by looking at screenshots of the live app on an Android phone. Built:
**one app font**, Inter, kept as a file in the app (`app/fonts`, 48 KB, Latin letters only, no new package, nothing fetched at
build time or from another site). Before, the app drew in whatever the phone's system font was, so a phone with a
decorative system font showed all of GRAPPlive in handwriting; any letter outside the file (such as the Twi ɔ and ɛ) is drawn by the system font.
**Product cards:** the old price and "Save 30%" now sit on their own row under the price and cart button; next to the
button they wrapped onto two lines each on a phone-width card. **Labelled tab bars:** every tab (buyer, seller, rider and
GrappStore) shows its name under the icon and the current page is marked for screen readers (`aria-current`); the raised
"+" button in the GrappStore bar is deliberate and left as it was.
On the seller bar the box icon meant Orders and the bag meant Products, the reverse of what most people expect, so the
labels matter. The bar is 61px tall, inside the `pb-16` every page leaves; GrappStore pages leave `pb-24` so the raised
button does not cover the last cards. **Meet the sellers:** each name has room for "Electronics" and wraps long names, so
neighbours no longer run together. **Code screen:** the 4-digit code submits by itself, accepts digits only, asks the phone
for the SMS code (`one-time-code`), shows the number as `+233 24 123 4567`, has "Resend code" after 30 seconds and "Change
number". **A real bug fixed on the sign-in screen:** "024 123 4567" (the usual way to type a Ghana number) saved
`+2330241234567`, which is not a number; the leading 0 is now dropped (`lib/auth/phone.ts`, tested). Also: the seller
dashboard banner says "No orders need your attention" instead of "You're all caught up", which sat under an unfinished
setup checklist and read as a contradiction; carousel slides always stop on a slide (`snap-always`). Walked at 360px wide
in a browser (no sideways overflow on sign-in, code, home, GrappStore or the dashboard). *Not done:* **browsing before
signing in** (the whole app starts at the phone screen; letting people browse and asking for the number at checkout
changes the session flow, so it needs a decision first); a WhatsApp code option (needs the backend); the empty live tiles,
grey avatars and placeholder photos stay as phase 2 decided; the dashboard card grouping stays on the revisit list.
The font was checked on one phone width; a screen-reader pass of the new labels was not done.

*Phase 7e notes (tab bar icons).* Reference screens from two Qatar shopping apps showed what "modern, a bit 3D" means in
practice: chunky two-tone icons and a soft tinted shape behind the current tab. Built as **plain inline SVG**
(`components/ui/icons/TabIcons.tsx`, under 1 KB each, no image files, no new package, original drawings): every icon is one
solid shape plus a lighter layer of the same colour, so one text colour themes it (current tab brand orange, the rest muted
grey). The box (Orders) has three shaded faces for depth. The buyer, seller, rider and GrappStore bars all use them, and the
current tab gets a brand-tinted pill behind its icon (and `aria-current` from 7d). The bar is 63px tall, still inside `pb-16`.
The GrappStore "+" is untouched. *Not done:* the sheet icons (photo search, scan, track order, request an item) and the
home category circles keep their current look; category photos in the style of the reference apps need real product
photos, so they wait for real content as phase 2 decided. Checked in a browser at 360px wide on the buyer, seller and
GrappStore bars; the rider bar's two new icons (bike, route) were checked drawn large, not in the live rider screens.

*Phase 7f notes (sign-in look).* The sign-in screen now follows the layout people know from big shopping apps, taken from
a reference screenshot: the **logo block** (a drawn GRAPPlive mark, "GRAPP" in black and "live" in brand orange, the tagline),
a large heading, one big phone field with a phone icon and the +233 prefix, and one big button (`components/auth/AuthHeader.tsx`,
`components/ui/BrandMark.tsx`). The button is pale until the nine digits are complete, so there is no error to hit after tapping
it; while typing, a hint says what is missing. Enter on the keyboard sends the code. The code screen uses the same header and
sizes. Left out on purpose: the reference's OTP/Password switch (there is no password in GRAPPlive), a "Remember me" box (the
session is already kept on the phone), a language picker, and a "Contact customer service" link (there is no support
number or page to point to yet). *To do when real:* swap the drawn mark for the real logo file; add the support contact.
Checked in a browser at 360 and 320px wide (no sideways scroll; at 320px tall the sign-in page scrolls a little).

*Phase 7g notes (sign-in page, every piece).* The sign-in page now has every element of the reference login screen:
**language chip** (round Ghana flag and EN; English is the only language, the list says more are coming), **close** button
(goes to `/home`, where a signed-out visitor can already browse), the logo block, the **heading** ("Login to your account",
"Welcome back! Please enter your details"), **"Sign in with"** between two lines, the **OTP / Password** switch, the phone
field (phone icon, `+233`, a "Phone number" placeholder) with the hint under it, a **Remember Me** box, the big **Login**
button (pale until the number is complete), **"Don't have an account? Sign up"**, and **"Need Support? Contact customer
service"** on a white card with rounded bottom corners over a grey strip that holds the Terms line. Login and Sign up are the
same steps underneath (number, then code), so tapping Sign up only changes the words (heading, button, "Already have an
account? Login"). *Honest about what does nothing yet:* the **Password** tab shows the password field (with show/hide) but
there are no passwords, so it says so and still ends with a code by SMS; **Remember Me** is a box only (the session is
already kept on the phone); **Contact customer service** says "coming soon" until a number is set in
`lib/config/support.ts` (then it opens a WhatsApp chat). Also: the page-wide keyboard focus outline is hidden on fields that
draw their own ring (`field-bare`), so a focused sign-in field shows one ring, not two. Checked in a browser at 360 and 320px wide
(no sideways scroll), including Enter to send the code, the Sign up and Password views, the language list, and Close.

*Phase 7h notes (Feed v1 on Discover).* **The decision:** GRAPPlive does not host or stream video (too expensive); sellers keep going live on
their own TikTok, Instagram or Facebook, and the feed is built from what they already do there. Discover is now a real feed ("For you" and
"Following") instead of one static mock-up. **Three kinds of item** (`lib/feed/feed.ts`, pure and tested): (1) a **live session** the seller
scheduled in Go live: an announcement with **Add to calendar** (a real `.ics` file, so the phone's own calendar rings 15 minutes before even
with the app closed; `lib/feed/calendar.ts`), then **Live now** with a Watch button (it opens the existing hand-off page, which opens the seller's
real profile), then a **recap** for a day where the pinned product can still be bought; (2) a **drop**: a photo, a short line and an optional
product, which stays for 24 hours; (3) a **link post**: the seller pastes a link to one of their own TikTok, Instagram or Facebook posts and
ties up to 3 products to it (`parsePostLink` only accepts https links on those platforms' own domains, never look-alikes or other schemes).
Sellers post from **Dashboard > Post to Discover** (`/storefront/post`), where they also see and delete their posts. Order: live now, then
what starts next, then everything else newest first; at most 40 items. The **ring** around a seller on the home screen is now real: orange
only while they are live or have a fresh drop. **Rules kept:** no counts anywhere (a heart is private to the person who tapped it, nothing says
how many watch, like or comment), nothing invented, and photos are shrunk to 720px before saving; only 12 photos and 40 posts are kept on the
phone (an old drop is removed first, an old link post only loses its cover). **Assumptions to know:** "live now" lasts 2 hours after the start
time because the seller never says when they finish; posts and sessions are saved on the phone like the rest of the prototype, so one shared
feed across phones needs the backend (Phase 8); two sample link posts (Ama's Fashion House on TikTok, Kojo Electronics on Instagram, never
saved or deletable) keep Discover from being empty the first time. **Not done:** comments and live chat (they need the backend, and stay out
until real); buyer photos after delivery and creator or affiliate links (still deferred); opening a seller's TikTok straight on their live
page (`tiktok.com/@handle/live` is untested, and Instagram and Facebook have no stable live link), so Watch opens the profile; the two
"Live now" tiles on the home screen are still the sample placeholders from phase 2 and are not yet fed by this. Checked in a browser at
360px wide: seller posts a drop and a link (bad links refused, a fourth product refused), buyer sees live now, going live, drop and link
cards, the calendar file downloads, a heart survives a reload, and Following shows the empty message.

*Phase 7i notes (product cards).* The cards were uneven because the rating row and the old-price row only appeared on some products, so a discounted card was taller than a plain one, and they felt heavy (a border and a lift on every card, a solid orange cart button, five accents on a card about 170px wide). Now each card has fixed rows (name two lines, a seller-and-rating line, price, and a reserved old-price row), so cards in a row always match (measured at 360px: all cards in a grid 298px tall on Categories, 339px on GrappStore). **Two families kept:** GRAPPlive sellers' cards have a square photo, no border and a soft tinted cart button; GrappStore cards have a taller 4:5 photo, a thin border, the solid orange cart button and a "GrappStore official" line. The price is the one brand-coloured item; the placeholder is a soft tint with the woven texture instead of an animated grey block; the heart and cart buttons are 36px; the hover lift is gone and the GrappStore flip now takes its height from the front face. *Not done:* "Top seller" still shows on every sample product because the sample data marks them all that way (it should come from the shop health score once there is real data); the small horizontal cards at the top of GrappStore are a different component and were not changed; a product with no photo yet still shows the placeholder.

*Phase 7j notes (Home header).* Taken from screenshots of the Taobao app: the orange header stays at the top while the page scrolls underneath. Row one is the delivery location and the category tabs ("For you" is Home; Fashion, Phones, Home and Beauty open that category; the row scrolls sideways), row two is the search bar as a white pill with a round search button, with the bell beside it once signed in. The orange carries on under the header in a rounded band holding the welcome line and the Instant Confirm protection line (white on the brand orange, 4.7:1). The grey category circles were removed because the tabs replace them. The bell and the location button got an `onBrand` look (white; the unread count is a white badge) and the header's focus outline is white, since the usual orange one can't be seen on orange. Checked in a browser at 360px: the header's top stays at 0 after scrolling 867px. *Not done:* no scan, camera or voice search (the existing photo search is GrappStore-only); the tab row has no "Free delivery" or other non-category tabs; only Home has this header (Categories, GrappStore and other pages are unchanged); a long area name is cut at 96px; Taobao's two-column staggered feed was not copied (the even cards from 7i stay).

*Phase 7k notes (Categories page).* Made from screenshots of the Temu app, taking the pattern and not the look (AGENTS.md §29): a rail of main categories (Featured first, then Women, Men, Kids, Fashion, Phones & Gadgets, Electronics, Home & Kitchen, Beauty & Care, Accessories), and on the right the picked category's sub-categories as three-across round tiles, a "View all" tile, a small "Hot" tag, then that category's products in two columns. Both panes scroll on their own under the orange search header from 7j; the tab bar stays. Picking a rail item resets the right pane to the top. The rail is a proper tab list (keyboard and screen-reader friendly), each rail row is at least 48px tall. The tree is in `lib/mock-data/categoryTree.ts` (6 tests). *Not copied on purpose:* Temu's "Free shipping / price adjustment" strip, its HOT badge style and its banner. *Not done, be aware:* products carry only a main `category`, so every sub-category tile opens its main category's list (there is no sub-category filter until `CatalogProduct` gets a `subcategory` field); the round tiles show a tinted circle and an icon because there are no sub-category photos yet (`imageSrc` is ready on each entry); "Hot" is set by hand, not from sales; no "Sort by"; the selected rail item is not kept when you leave and come back; GrappStore's own categories page is unchanged. Checked with `npm run build` (clean TypeScript) and `npm test` (660 pass); **not checked in a browser**, so the 60px header / 64px tab bar height maths and the narrow two-column product cards (about 125px wide at 360px) still need a look on a phone.

*Phase 7l notes (sub-category filter).* `CatalogProduct` gained an optional `subcategory` (a slug from `lib/mock-data/categoryTree.ts`); the six sample products were given one (the three Ankara/kaba pieces under Fashion > Traditional wear, the headwrap under a new Fashion > Headwraps & scarves, earbuds under Phones > Earbuds, the shea butter set under Beauty > Skincare). A Categories tile now opens `/category/<main>?sub=<slug>`: the page shows that sub-category's products, titled with its name, with an "All <main>" chip to go back to the whole category. A `?sub=` that is not a sub-category of that main category is ignored (the whole category shows). Added `getProductsBySubcategory` and `getSubCategory` (3 more tests). *Not done:* most tiles are still empty (only 4 sub-categories have a sample product), so most open "No products in this category yet"; products a seller adds have no sub-category field in the add-product form yet, so they show under their main category only; the tile pictures are still tinted icons (no photos); GrappStore's officialCatalog products were not given sub-categories.

*Phase 7m notes (sub-category picker).* The add-product and edit-product forms had the same category dropdown pasted twice; both now use one `CategoryFields` component: the main category, then a sub-category dropdown filled from `lib/mock-data/categoryTree.ts` (so the seller sees the same list the buyer's Categories page uses), with "Not set" allowed. Changing the main category clears the sub-category. The category labels in the form now match the buyer page ("Kids" not "Children", "Phones & Gadgets", "Home & Kitchen", "Beauty & Care"). `useCatalogStore` checks on every add and update that the sub-category really sits under the product's category and drops it if not, so a product can't end up under the wrong tile whichever form or future API wrote it (4 new tests). *Not done:* products a seller made before this keep no sub-category until edited; the sub-category is optional, so a product left on "Not set" shows under its main category only; Go Live and the GrappStore product form were not touched.

*Phase 7n notes (make seller products show).* Two bugs made 7l and 7m look broken. (1) Home, Categories and `/category/[slug]` read the built-in sample products (`catalogProducts`), not `useCatalogStore`, where a seller's add and edit are saved, so a product a seller added never appeared there (only the seller's own profile page read the store). New `components/ui/LiveProductGrid.tsx` reads the store and shows live products only (drafts, paused and out-of-stock stay with the seller), filtered by category and sub-category; it shows the built-in samples until the store has loaded, so there is no empty flash. Home, the Categories right pane and the category page use it. (2) The store is saved in the browser and, once saved, replaces the built-in samples, so anyone who had opened the app before 7l kept samples with no sub-category and every tile stayed empty. The store is now version 1 with `migrateCatalogState`, which fills in the sub-category on saved sample products by id (never over a seller's own value; 3 tests). **A new product starts as Draft:** set it to Live or buyers will not see it. *Not done:* Search, Discover and the seller profile's own count still read what they read before; out-of-stock products are hidden from these lists (they were shown before only because the samples were never out of stock); the GrappStore side is unchanged.

*Phase 7o notes (sales book, opening cash).* The one sales-book extra kept after the 6a review. When a day starts, the card compares the cash entered with what the last close counted and, if they differ, says so in plain words ("Your last close counted GHS 95. You are starting with GHS 25 more."). It is a note, not a block: cash can honestly change overnight (a deposit, change put in). The day remembers the last close's count (`lastCountedGHS`, copied when it opens) and its summary carries `openingDifferenceGHS`, so the day's report and the closed-day report show "GHS 25 more than the last close counted" under the opening cash; a day that matches, a first-ever day, and days opened before this show nothing. Old closed days are untouched (they never had the figure). Rules in `lib/sales/rules.ts` (`lastCountedGHS`, `openingDifference`), 6 new tests. *Still deferred, as agreed:* credit sales, linking sales to the Customers list, receipts. Also fixed the stale line in the 6a notes that said 6b was next.

*Phase 7p notes (Back office, Promote, QR code).* The Dashboard's Customers and Payouts quick cards only repeated two footer tabs, so they are replaced. **Back office** (`/back-office`) lists the tools sellers could only reach by knowing where to look: Sales book, Analytics, Payouts, Team and attendants, Verification, Holiday mode. **Promote** (`/promote`) lists Share your shop, Shop QR code, Post an update and Go live. Both are the same `HubPage` component fed by a list in `lib/seller/backOffice.ts`, so a new tool is one more line there. Who sees what comes from the sales book's existing `canShop` rule (each tool names the action it needs): an attendant sees only the Sales book in Back office and only Share and QR in Promote; the owner sees all. The **shop QR code** is on the share screen (`/storefront/share#qr`, drawn from the shop link, black on white so a scanner can read it). It adds the `uqr` package (0.1.3, exact version, MIT, no dependencies), loaded only when that card is on screen. 8 new tests (tool lists, role filtering, every link points at a real page, QR drawing). *Not done:* Status poster and "share a customer review" images (7q); "Invite friends and earn" is left out because the referral code here only tags where orders come from, there is no invite-and-earn screen; discount codes (no coupon system and it involves real money); WhatsApp contact buttons already exist on the product and shop pages, so none was added; the QR code has no download button (the seller shows it from the screen or screenshots it); not checked in a browser.

*Phase 7q notes (posters).* Two new Promote tools. **Status poster** (`/promote/poster`): pick one of your live products and where you will post it (WhatsApp, Instagram, TikTok or Facebook); the app draws a 1080x1920 picture (shop name, product photo, name, price with a crossed-out old price when on sale, and a QR code) and the **Share picture** button opens the phone's share sheet with the picture, so it can go straight to WhatsApp Status or Instagram. A link written inside a picture can't be tapped, so the caption (shown on screen with a Copy button) holds the tappable product link, tagged `?ref=<platform>` so the share screen's orders-by-source counts it. **Share a customer review** (`/promote/review`): the seller's own real reviews (delivered orders only) that have a comment and 4 or 5 stars, drawn as a 1080x1080 card (stars, the quote, the buyer's short name "Efua A., verified buyer", the product, the shop, a QR code). Where the browser can't share files it saves the picture to the phone instead. Drawing is canvas only, no package. The layout (`lib/seller/poster.ts`: what goes where, text wrapping, the caption) is plain code with 17 tests (layout, wrapping, captions, which reviews qualify); `lib/seller/posterCanvas.ts` is the thin part that paints it and was **not tried in a browser**: check on a real phone that the text fits, the photo is cropped well, the QR code scans, and the share sheet offers WhatsApp. Posters are open to attendants (like sharing the shop), review cards to the owner only. *Not done:* the picture has no template choice or colours of its own, no photo for products without images (a lettered panel is drawn), no video, and no way to edit the text before sharing.

*Phase 7t notes (real Analytics).* The Analytics screen showed fixed sample numbers (GHS 1,842, the same three best sellers, the same pie) to every seller, including a brand-new shop. It now reads the seller's own data, counted the way the sales book's day report counts it (`lib/seller/analytics.ts`): app orders **delivered** in the last 7 days and not voided by staff, plus sales-book entries that are not voided; a correction takes its sale's money and units back out and a replacement sale puts the right ones in. The screen shows: total sales split into app orders and sales book; a line of the 7 days (real days, oldest first; flat when there are no sales); best sellers (top 3 by units, app orders and sales book merged by product, with the money); a pie of **where sales came from** (App orders, In person, WhatsApp, Instagram, TikTok, Other; empty ones left out; percentages always add to 100); and "Not moving": the seller's live products with no sales in 7 days (left out when there are no sales at all, since then everything would be listed). A shop with no sales sees "No sales in the last 7 days yet". **Removed on purpose:** "Live conversion %" and "MoMo confirmation rate": nothing records live viewers or how long a MoMo confirmation took, so any number would be made up; they come back when there is data behind them. `lib/mock-data/analytics.ts` is deleted. The page waits for the orders, sales book and catalog stores to load before showing anything, so a shop with sales never flashes "no sales". 13 new tests. *Not done:* only a 7-day window (no range choice yet); money from delivery fees and the service charge is not counted (items only, like the dashboard); not checked in a browser.

*Phase 7u notes (seller contact details, part of item 1.2).* A seller's WhatsApp number and social handles were read off a product: the product page used the copy made when the product was created, and the shop page used whatever the seller's FIRST product carried. A new seller's products are created with no contact details at all (only the demo shop's first product donates its copy), so a seller who typed their WhatsApp number in Edit storefront never showed one to buyers, and changing a number never reached products already listed. New `lib/seller/contact.ts` (`resolveSellerSocials`) and hook `useSellerSocials` read the seller's own saved profile first (a cleared field stays cleared), then the sample shop's starting record, then the product copy only as a last resort. Used by the four places that showed contact details: the product page's contact options, the shop page's Chat button (new small `SellerChatButton`), the Direct MoMo card's "ask for their number" WhatsApp button, and the live page's TikTok/Instagram/Facebook handle. 6 new tests. *Not done:* the seller's name, orders completed and reply time are still copied onto each product (a renamed shop keeps its old name on old products), and the public shop page for a brand-new seller still shows "Seller not found" because that page is built from the fixtures; both need a real seller table on a server (the rest of item 1.2). A seller's edits are saved on their own phone, so another device can't see them until there is a backend. Not checked in a browser.

*Phase 7r notes (staggered feed).* Asked for after looking at Taobao: the cards are no longer one height. Two columns, each card dealt to the shorter column (left on a tie), so the order reads left, right, left, and loading more never moves cards already on screen. The photo's shape (height 1 to 1.5 times the width) comes from the product's id (`lib/ui/cardLayout.ts`, tested), so a product always has the same shape; a real photo is cropped to it. The rows under the photo are still fixed (name, seller and rating, price, old price), so only the photo changes a card's height. This replaces the equal-height goal of 7i; the two card families (seller and GrappStore) are unchanged. Measured at 360px on Home: card heights 298 to 380px. *Not done:* the shape is not the photo's real shape (products have no stored photo size yet); always two columns, also on a wide screen; the seller's own Storefront list has its own card and was not changed; the search bar icons (scan, camera, microphone) are waiting on decisions.

*Phase 7s notes (search bar icons).* The Home search bar now reads, left to right: scan, the words "Search GRAPPlive", camera, microphone, and the round search button, as on Taobao. **Scan** opens the GrappStore Scan & shop page and **camera** opens the GrappStore Photo search page: both are still the demo pages (the scan page has a Simulate scan button that always finds the same product; photo search shows fixed matches), and both only cover GrappStore products. **Microphone** is real: it uses the browser's own speech recognition (Chrome on Android; needs a connection), listens in en-GH, and opens `/search?q=<words>` with the words filled in; it is hidden where the browser has no speech recognition, and a blocked microphone or no connection gets a short message. The search page reads `q` from the address. Tested in a browser with a stand-in recogniser: the mic shows with support, hides without, and "ankara dress" arrived in the search box; the real microphone was not tried (no device here). *Not done:* real photo search and real scan (need a vision service or a QR/barcode reader; the browser's BarcodeDetector could do QR on Chrome Android); the spoken language is fixed at en-GH (no Twi or other Ghanaian languages); voice search finds products by name and seller only, like typing.

*Phase 7v notes (Home cards and shortcut icons).* **Removed:** the Today's Market banner (a placeholder with a countdown stuck at 02:14:09 and nothing behind it) and the grey Live now tiles (placeholders). GrappStore's own "Deals of the day" countdown is a separate feature and was not touched. **Added:** (1) a row of cards, each holding two small cards, all taken from the same feed as Discover so nothing is invented: *Live* (a session that has started, then the next to start, with the real time), *24-hour drops* (the seller's photo and a real "23h left" countdown), and *Sellers showing products* (links to the seller's own TikTok, Instagram or Facebook post; it opens on that platform). A card with nothing in it is left out, and with nothing at all the section is. On a new phone only the last one shows, from the two sample posts. (2) A **slow photo slide** (`PhotoMotion`, a fade between up to four photos every 3.2 seconds, with no motion for people who asked their phone for less) on the posts card: the post's cover, then the photos of the products it is tied to. It uses photos sellers already uploaded and stores nothing new. (3) A row of **shortcut icons** under the cards: Live, GrappStore, Verified, My orders, Wishlist, Following, Rewards; a test checks that every one opens a page that exists. **The video decision still stands:** GRAPPlive hosts no video, so a seller's "video" is a link out plus the photo slide; a short looping clip recorded in the app needs the backend's media storage (Phase 8) and was not built. *Not done:* sample drops and lives do not exist, so those two cards only show once a seller makes one; the seller-posts card shows a letter instead of a photo when a post has no cover and its products have no photos; the shortcut icons do not have the "short cards" (a small pop-up per icon) that were mentioned, they open pages; no "Deals" grid card yet.

*Phase 7w notes (storefront reviews).* Found while checking the seller screens for sample data. A buyer's review (written after a delivered order) already shows on that product's page, and feeds the seller health score, but the seller's own Storefront read only the sample reviews and the sample shop's fixed rating, so real reviews never appeared there and a new seller's rating stayed empty. `lib/seller/storefrontReviews.ts` now builds what the Storefront shows: the seller's real reviews first (newest first, marked "Verified buyer", a rating alone with no comment shows just the stars), then the sample ones that belong to the sample shop. The header rating and the "Total reviews" tile are the real buyers' average (one decimal) and count as soon as there is one real review; until then the sample shop keeps its own figures and a new seller shows none (no made-up rating). 6 new tests. *Not done:* the buyer-facing shop page (`/seller/[id]`) still shows the sample figures only, and a seller can't reply to or report a review. A sample shop with a few real test reviews now shows their average (for example 5.0 from 3 reviews) instead of the sample 4.8 from 1,240. Not checked in a browser.

*Phase 7y notes (Make an Offer).* From the blueprint's Figure 1 and AGENTS.md §6.3. **Seller:** the add and edit product forms get "Allow offers" and an optional private minimum price (an offer under it is turned away with "too low"; buyers never see the number). A seller's **Offers** page (`/offers`, owner only, linked from Back office and from a dashboard card when something is waiting) lists offers to Accept, Counter (between the offer and the listed price) or Decline, with an optional message. **Buyer:** a product with offers on shows "Make an offer" (sign-in needed); `/product/[id]/offer` is a thread of cards like the mockup (the product with a "Negotiable" tag, your offer, the seller's counter with Accept / No thanks, then "Accepted · Price agreed" and **Checkout at GHS 150 (Instant Confirm)**). Quick amounts of 5, 10 and 15 percent off help, any amount below the price can be typed. **Rules** (`lib/offers/rules.ts`, `lib/store/useOffersStore.ts`; 48 new tests): the flow is offer, then accept / counter / decline, then the buyer accepts a counter, then checkout at the agreed price (negotiation never bypasses the platform's record); only the offer's own seller can answer and only its buyer can accept a counter or withdraw; the seller and the buyer each have 24 hours to answer, and an agreed price is good for 24 hours; one live offer per buyer per product, and after a decline the next offer must be higher; an agreed price covers ONE item and never more than the listed price; the cart line stores only the offer's id (the price is looked up from the offer at checkout, so an edited cart can't invent one); the order is placed at the agreed price and the offer is marked used. If an agreed price ends before checkout the buyer is told and charged the listed price. **Decided differently from the mockup:** the mockup's seller counter card says "Accepted · Price Updated" and "free delivery included" while checkout charges GHS 15 delivery; here a counter waits for the buyer to accept it, and the agreed price is for the item only (delivery is charged as usual). **Sample data:** offers are switched on for the sample Ankara dress and the sample shea butter gift set (private minimum GHS 50) so the feature can be seen without setup; the saved product list moves to version 2 with a one-time migration that does this for people who already have saved copies (a seller's own choice afterwards is never touched). **Also fixed on the way:** the cart page read the built-in sample products, so a seller-added product vanished from it; it now reads the live catalog like checkout. *Not done:* free chat text (a real chat needs a server; the thread is offer cards with a short message on each offer), notifications to the seller and the buyer (the dashboard card and the Offers page are the only alerts; offers also show only on the device they were made on until there is a backend), the checkout redesign from the mockup's right side (voice directions, MoMo network choice, "Pay For Me"), and offers on GrappStore. Not checked in a browser.

*Phase 7z notes (checkout after the blueprint).* Compared the blueprint's Figure 1 (right phone) with the existing checkout and took what fits the roadmap. **Added:** under the title, "2 items · <area>"; an item bought at an agreed price shows "Agreed price · you save GHS 10" in the order summary; the digital address field is labelled GhanaPostGPS and has a copy button; with Instant Confirm chosen, an "Approve with" choice of MTN MoMo, Telecel Cash or AT Money (AGENTS.md §8) and "You'll approve on <your number>" (the choice is only remembered on the device, in `usePaymentPrefsStore`; nothing is charged through a network until mobile money is connected); the pay button names the method ("Pay GHS 165 with Instant Confirm", "Place order · pay the seller GHS 165", "Place order · pay GHS 165 on delivery", so only Instant Confirm says "pay", because only then does GRAPPlive take the money), with the line "GRAPPlive holds your payment until your order is delivered, and releases it only with your 4-digit delivery PIN" under it. **Shown as "Soon", not built, on purpose:** the **Pay For Me link** (a payment link someone else opens is a server feature; the roadmap lists payment links under "waits for the backend") and **voice directions for the rider** (the roadmap keeps voice recordings for the backend phase because they are personal data and have to reach the rider on another phone; the existing voice note on a buyer request is deliberately not saved across reloads). **Kept from the roadmap's checkout trust fixes (Phase 1) and not changed:** the title "Checkout", items then delivery then payment then totals, notices that block the pay button, the per-seller grouping and free-delivery nudges, the delivery day picker, Direct MoMo and Cash on delivery (AGENTS.md §17 treats cash as a controlled workflow, so it stays), "what protects you" under each option, and the Instant Confirm fee line (the mockup's total leaves it out; hiding a fee we charge would be wrong). The mockup's "(Standard)" after the delivery fee was not added: the app has no standard delivery class. The checkout page's `payButtonLabel`, `escrowLine`, `bargainSavingGHS` and the network list are in `lib/checkout/` (7 new tests). The voice "Soon" row shows only on GRAPPlive's checkout (GrappStore's checkout shares the form but does not show it). Not checked in a browser.

*Phase 7aa notes (offer notifications).* Offers only worked if both sides happened to open the right page, so the notification wiring (`lib/notifications/wire.ts`, the one place that decides who is told what) now watches the offers store like it watches orders and deliveries. **Seller** is told: "New price offer" (who offered what for which product, and that they have 24 hours), "Your counter-offer was accepted", "Offer withdrawn". **Buyer** is told: "Your offer was accepted" (with the 24 hours to check out), "You have a counter-offer" (with the price), "Your offer wasn't accepted". Each opens the right page (the seller's Offers page, or the buyer's offer chat for that product). A person is not notified about their own action; an offer the rules refuse makes no alert; marking an agreed offer as bought makes none (the seller already hears about the new order); and opening the app never replays saved offers as new (same rule as the other watchers). A new notification kind, "offer", was added. 6 new tests in `wire.test.ts`. *Not done:* no alert when an offer **runs out of time**, because nothing changes in the store when the clock runs out (that needs a server timer, with SMS and push, in the backend phase); and alerts show only inside the app on the device the action was made on, like every other notification until there is a backend.

*Phase 7-B1 notes (Start shopping block).* The empty cart, empty checkout and empty wishlist each showed one line and a "Browse products" button. They now share one component, `components/shop/StartShopping.tsx`, in this order: the screen's own short message and the button (checkout keeps its "Clear cart" button when the cart holds items that are no longer sold); a **trust strip** with three lines (Instant Confirm holds the payment until delivery, pay with Mobile Money or cash on delivery, the 4-digit PIN is how a rider hands over; the PIN itself is never shown); a sideways row **"Make an offer"** of live products whose seller takes offers; **"Trending now"** in the two-column feed; **category chips** from the category tree (each opens `/category/<main>`); and, **only for a visitor who is not signed in**, a quiet card "Sign in to check out and track your orders" with a Sign in button (it opens the existing sign-in sheet and does not promise the cart follows the buyer to another device). What is picked is decided in `lib/shop/startShopping.ts` (7 tests): only **live** products with stock left, anything already in the buyer's cart or wishlist is left out, a product shows in one section only, and "trending" is most sold first (the `unitsSold` figure is still a sample number until there is a sales pipeline), then most reviewed, then by name so the order is stable. Until the product store has loaded the built-in samples are used, so the block does not flash empty. The sign-in card waits for the saved session to load, so a signed-in buyer never sees it flash. *Not done:* the wishlist page still reads the built-in product list, not the live store, so a seller-added product that a buyer hearted does not appear in it (found while doing this, not changed here); "trending" is not real sales; the signed-out cart and wishlist still need sign-in to add anything, as before. Not checked in a browser.

*Phase 7-B2 notes (fuller cart page).* A cart with items was a bare list: each line had a grey placeholder square, never the product's photo, and nothing under the total. Now each line shows the product's first photo (or the placeholder when it has none) and links to the product page (GrappStore items to their own product page). Under the total, **"You may also like"** shows up to 6 live products in the two-column feed: products from the same main categories as the cart come first (most sold first), then other popular products; anything already in the cart is left out (`pickAlsoLike` in `lib/shop/startShopping.ts`, 3 new tests). *Not done:* the wishlist still reads the built-in product list (see 7-B1); the checkout page's order summary has no photos; "popular" is still sample sales numbers. Not checked in a browser.

*Phase 7-B3 notes (wishlist and checkout photos).* The wishlist page looked products up in the built-in sample list, so a product a seller added and a buyer hearted never appeared there; it now reads the live product store like the cart and checkout (samples until the store has loaded; a product the seller deleted drops out). Checkout's order summary rows showed a grey square; they now show the product's first photo when it has one. *Not done:* a hearted product that is later paused or out of stock still shows in the wishlist (it is still the buyer's saved item; its card shows the state); the wishlist has no tests of its own (a page, no new rule). Not checked in a browser.

*Phase 7-B4 notes (rider Jobs screen).* The rider's Jobs screen now follows the mockup (image 1, left). **Top:** the area the rider covers with a pin, and an Online/Offline switch (same rules as before: not while a delivery is active, suspended, or ID not approved) next to the notification bell. **Verified card:** a red "GRAPP Verified Rider" card, shown only once staff have approved the rider's ID; it says trips done and rating, nothing invented (no "98% on-time" or "Top Tier" until those are real). **Today cards:** "Today's earnings" (the same `earnedSince` figure as the Earnings tab, with a link there to cash out) and "Deliveries today" with the km of those trips (`lib/delivery/riderToday.ts`, 4 tests; km are the stored trip estimates, not GPS). **Request card:** a header with a countdown ring (the same 30 seconds), pickup and drop-off with pins and a dashed line, "km trip · GHS payout", about how many minutes (the stored estimate), a "Collect GHS x from the buyer" line for cash orders, a full-width "Accept Order (24s)" button and a quieter Decline. The old Trips/Rating/Area row was removed (trips and rating moved into the verified card, area to the top). No dispatch, accept or cash rule was changed. *Not done:* the mockup's item line ("Shea butter gift set, 1 item") because the delivery record does not carry item names; the onboarding checklist and "Hot zones" of image 3 (planned 7-B8); "Withdraw to MoMo" is a link to Earnings, since instant cash-out waits for the backend. Not checked in a browser.

*Phase 7-B5 notes (rider Active job screen).* The Active job screen follows the mockup (image 4, left). **Header:** back arrow, "Active Job · #ABC123" (the last six characters of the order id) with a status chip (Heading to Seller, At the seller, Heading to Buyer, At the buyer, Returning parcel) and, top right, a **Support** button that opens WhatsApp once a support number is set in `lib/config/support.ts` (today it is empty, so it shows "Support · Soon"; it is not called SOS because nothing dispatches help). **Route card:** the next step, the seller to drop-off areas, total km and about how many minutes (stored estimates); the maps links stay on the pickup and drop-off cards below. **Order & Handover card:** the item names (looked up from the order on this device; the delivery record has none), the seller, "Seller packing photo · Soon", and **Call Buyer** and **WhatsApp** buttons. **Final step:** the buyer's code goes in **four boxes** (one real input behind them, so the number keyboard and paste work), a box titled "Instant Confirm Escrow Release" for Instant Confirm orders and "Confirm delivery" for the others, and a **Slide to Complete · earn GHS x** control that stays locked until four digits are typed; it is also a button (Enter or Space) for anyone who cannot drag, and springs back if the code is wrong. The same `completeDelivery` call and the same 5-tries lock are used, so no rule changed; the other steps keep their normal buttons, and failure reporting, handing a job back and the return flow are as before. `lib/delivery/riderJob.ts` (8 tests). *Not done:* a live map (no map package; the route card says so), the seller's packing photo, the drop-off photo option, in-app chat (WhatsApp stands in), and SOS. "Release GHS x" is worded as "added to your earnings" because that is what happens now; instant payout to MoMo waits for the backend. Not checked in a browser.

*Phase 7-B6 notes (rider Wallet).* The rider's Earnings tab is now the **Wallet** (image 2, left); the address stays `/rider/earnings` and the tab and the few messages that said "Earnings tab" now say "Wallet". **Balance card:** "Available Balance" (the same `availableToCashOut` figure as before) with Today and 7 days under it and the Cash out to MoMo button; it is worded as a request, not "instant", and still says no real money moves in the prototype. **Two boxes:** "Pending delivery" (the pay of the rider's trips in progress, paid once the buyer's code is entered; the mockup calls it Escrow Pending) and "Cash to hand over" (cash collected and not yet settled, with a "Settled" tick when it is 0; it jumps to the cash section). **Transaction History:** the latest 5 rows with See all: each delivery fee earned, half fees for deliveries that did not happen, the delivery fee kept from cash (a minus row), and cash-outs. Those rows add up to the balance figure (tested). `lib/delivery/wallet.ts` (4 tests) only lists figures the earnings rules already give; no pay rule changed. The cash handover section is unchanged. The old Today / 7 days / Trips boxes were folded into the balance card and the Jobs screen. *Not done:* the mockup's filter button, the MTN and Telecel logos (brand images we do not have), Peak Hour Bonus rows (no bonus rule exists), and instant cash-out (waits for the backend). Not checked in a browser.

*Phase 7-B7 notes (rider Account & Profile).* The rider Profile follows the mockup (image 2, right). **Header:** the rider's initial, name and "GRAPP Verified Rider" once ID is approved (otherwise the ID check status). **Your delivery record** replaces the mockup's "Rider Health Score": four figures counted from the rider's own deliveries (`lib/delivery/riderRecord.ts`, 5 tests): **On-time** (delivered within the estimated time shown to the buyer), **Rating** (the buyer-rating average the rider already had, with how many buyers), **Accepted** (jobs taken against jobs taken plus declined, missed or handed back) and **Handed back** (a count). A percentage shows only after 3 trips, otherwise a dash, so one late trip cannot read 0%. *There is no single score, "98%" ring or "Top Tier dispatch priority" on purpose:* that needs a formula GRAPPlive has not chosen, and a score that decides who gets jobs must be fair and explainable; say if you want one and how it should be worked out. "Handed back" can over-count if two riders handed back the same job, because the log does not say which rider (exact once the backend records it). **Also:** "Daily bonus quest · Soon" (no bonus rule or amounts exist), a "Vehicle & ID check" row that opens the verify page, "App settings & language · Soon", and an **In an emergency** box with a **Call 112** button (112 is the national emergency number; please confirm it is the one you want) plus a note that one-tap SOS to dispatch needs the backend. The mockup's "Offline Mode Sync Ready" and "Vehicle & Documents: license, roadworthy, insurance" were left out because there is no offline mode and only the ID is checked today. Switch to shopping and Log out are unchanged. *Not done:* the items above marked Soon. Not checked in a browser.

*Phase 7-B8 notes (rider onboarding).* **Setup form** (`/auth/role-selector`, after choosing Deliver; image 3, left): a labelled name field, vehicle buttons with icons (motorbike, bicycle, car), area buttons with a tick on the chosen one, and a **Continue to ID Verification** button that now goes straight to `/rider/verify` (a new rider cannot go online before staff approve the ID, so that is the next step). **ID photo tiles** (`/rider/verify`, image 3, middle): the two photo pickers are dashed tap tiles with a camera icon ("Tap to add: Photo of your ID", "Retake" once taken); the field is still a real file input (hidden, keyboard focusable), so the camera, the 100-300 KB shrinking and the size limits are unchanged. **Jobs screen** (image 3, right): the amber banner now reads "ID under review" while staff check it, with a **Getting started** checklist under it (profile set, ID and selfie sent, ID approved; the unfinished step links to the ID page) until the ID is approved; the offline box says "Complete verification to go online" for a rider who is not approved yet; and a **Where requests are** box lists the open same-day requests per area, busiest first (`openRequestsByArea`, 2 tests; it counts requests, it does not call an area "high demand"). *Not done, and why:* **vehicle plate number**, **MoMo payout number and network**, **several areas** and the **emergency / guarantor phone** from the mockup each need a new saved field and (for the guarantor, who is a third person) a decision on what staff may see, so they are left for a data change you decide on; the payout still goes to the rider's sign-in number as the Wallet says. Also left out: "Usually approved within 2 hours" and "Est. 2 hrs" (no promise exists), and "Watch 60s Instant Confirm Guide" (no video yet). Not checked in a browser.

*Phase 7-B9 notes (rider private details, security first).* The three details left out of 7-B8 are in, built around who may see them. **Kept apart:** `useRiderPrivateStore` (keyed by rider id), not the rider record that buyers, sellers and many pages read, so they cannot leak by accident. **Who can write:** only the rider themselves, signed in as a rider, and only their own (same guard as the ID store); a shopper session, another rider and staff are refused. **Who can read:** the rider reads their own (`ownRiderPrivate`); a GRAPPlive staff session reads anyone's (`staffRiderPrivate`); nobody else, and buyers, sellers and other riders never see them. **Masked:** the payout number and the guarantor's number show as `024 ••• 192` everywhere except the staff ID card, where staff need the guarantor's whole number to call (the payout number stays masked even there). **Rules** (`lib/rider/privateDetails.ts`, 10 tests): plates like GR-4821-24 (none for a bicycle); a Ghana mobile number in any usual form; the network is chosen, not guessed from the prefix (numbers move between networks); the guarantor must be someone else. **Payout safety:** changing the payout number or network needs the number typed twice, and starts a **24-hour wait before the next cash-out** (`cashOutLockedUntil`, held both in the Wallet screen and inside `requestCashOut`), and the rider gets a "Payout number changed" notification that never shows the number, so if a stolen phone is used they have a day to tell support. The first number saved at setup is not a change. **Where:** the setup form asks for plate and Mobile Money (the number starts as the sign-in number); the ID page asks for a guarantor; the Profile has a Vehicle & payout card to view (masked) and change; the Wallet shows the masked payout; the staff Rider IDs board shows plate, masked payout and guarantor on each pending card. 8 store tests, 1 notification test. *Honest limits:* like every store in the prototype this is saved in the browser, so it is only as private as that browser; real protection (encryption, who read what, a log of changes, support able to freeze a payout) is the backend, phase 8. The guarantor is kept while the rider is active; deleting it when a rider leaves, and whether staff may see it only while an ID is pending, are decisions for you. Riders who set up before this have no details yet: the Profile asks them to add them, and the Wallet pays to their sign-in number until they do. Not checked in a browser.

*Phase 7-B10 notes (transparent access to guarantor details).* Decisions taken with the rule "security and transparency": **(1) Who opens it:** only GRAPPlive staff, and only on purpose. The staff reader (`staffRiderPrivate`) no longer returns the guarantor at all, only that one is on file; the name and number come from `revealGuarantor(riderId, reason)`, which needs a staff session and a reason, **writes the look to an append-only log before handing anything back**, and refuses (and logs nothing) for a rider, another rider or a shopper. On the staff ID card the guarantor is behind a **Show name and number** button (reason "ID review"). **(2) The rider can see it:** the Profile has **Who has looked at your details** (the newest 5: "GRAPPlive staff (050 ••• 001) opened your guarantor details · ID review", with the time), and each look sends a notification with the reason and no number. **(3) Retention:** the guarantor is kept while the rider rides with GRAPPlive, and the ID page now says so, together with who can open it and that every look is logged. *Soon (needs the backend):* deleting it when a rider leaves (there is no "rider left" state yet), keeping the full log on the server (the browser keeps the newest 500), and a cash-dispute reason for opening it (GrappDashboard). The log is in the same browser as everything else here, so it is a design and rule check, not tamper-proof until phase 8. 6 new store and notification tests. Not checked in a browser.

*Phase 7-B11 notes (rider Active and History).* On a phone, **Active with no job** and **History with no deliveries** were each a title and one small dashed box, so most of the screen was blank. **Active (no job)** now has a card that says whether the rider is online or offline and what to do (Go to jobs / Go online), today's earnings, deliveries and km, the **Where requests are** box, and **How a delivery works** (four steps ending with the buyer's 4-digit code). **History (no deliveries)** has the same hero and steps. **History with deliveries:** a three-box summary (Deliveries, Delivered, Earned, half fees included), **All / Delivered / Not delivered** filters, and one card per delivery with the job number (#ABC123), route, time, pay and a coloured outcome word (Delivered, Returned, Cancelled, Failed); **tapping a card opens** the route and km, why it did not go through, the pay (or that a half fee waits for the seller to confirm the parcel is back), cash collected and the rating. The pay shown is the figure the earnings rules already give; none changed. `lib/delivery/historyView.ts` (4 tests). The mockup set has no History screen, so this follows the Wallet and Profile cards. *Not done:* the live map on Active (no map package), and history older than what is saved on the device (all of it is in the browser until the backend). Not checked in a browser.

*Phase 7-B12 notes (rider contact bar).* **Where:** a **Call** and **Message** bar fixed just above the tab bar on the Active screen, so it is always under the thumb (it replaces the Call Buyer and WhatsApp buttons that sat in the Order & Handover card). **Who it reaches:** the **seller** before pickup and when bringing a parcel back, the **buyer** after pickup (`contactTarget`). **Call** is an ordinary phone call; **no phone number is printed** any more on the rider's drop-off card (the buyer's order page already shows only "Call rider"); with no number the button says "No buyer number" or "No seller number" (GrappStore pickups have none, staff handle them). **Message is not chat** (real, order-pinned chat waits for the backend and is part of §17, owned by the other sandbox, so no thread store was added): it opens a list of **fixed quick updates** ("I'm on my way to you", "I've arrived at your shop", "I'm outside", "Please come to the gate", "I'm running about 10 minutes late", "Please have your delivery code ready", and "I'm bringing the parcel back to you" on a return), each sent to the other person as a "Rider update" notification that never carries the rider's number. Because the words are fixed, a delivery code, a number or abuse cannot be typed into one, which keeps the rule that a delivery PIN is never posted in a chat (the blueprint's "Please share 4-digit PIN" chip and the PIN shown inside a chat message were NOT followed). **Rules held in `lib/delivery/contact.ts` (11 tests):** only the rider on the job can send, only while the job is active (contact closes when it ends), only updates on the list for that step, and the same update cannot be sent twice within a minute. A WhatsApp link stays as "Need to type something?" for now. **Also in this patch:** the five raw `<a>` tags I had added (Support, Call 112, the Wallet cash jump, and the old Call Buyer and WhatsApp) and the rider maps links in `NavigateLinks` are now Next `<Link>` as AGENTS.md requires (three older raw `<a>` remain outside rider code: the signup support link, the buyer order page's Call rider, the Direct MoMo card); and the brand colour line in AGENTS.md now says orange `#D23F1B` (and the amber and red the code really uses), following the code. *Soon (backend):* quick updates reach the other person only in the same browser until push and the server exist; masked calling; real chat with Twi later; the buyer side has no quick-update inbox page yet beyond notifications. Not checked in a browser.

*Rider app: ideas still to do (compared with Bolt, Yango, Glovo, Uber and Didi, from general knowledge, not checked live).* **Buildable now, no backend:** (1) **pickup code**: the seller gives the rider a short code at handover, mirroring the delivery code, so the wrong parcel is not taken (7-B13); (2) **customer-unreachable flow**: a waiting timer, logged call attempts, then the existing failed-delivery pay rules (7-B13); (3) **rate the buyer back** so riders can avoid abusive customers (7-B14); (4) document expiry reminders for licence, roadworthy and insurance; (5) dark mode and larger text for night riding; (6) a seller-set "fragile" or "heavy" flag shown on the request. **Needs the backend (show as Soon, do not fake):** live map and turn-by-turn tracking; the rider's live location shown to buyer and seller; push notifications and a sound when a job arrives with the screen off (the most important one for riders); offline queue that syncs when signal returns; SOS with location and "share this trip" with a trusted contact; instant MoMo cash-out; tips from buyers; peak or quest bonuses (need money rules first); pickup and drop-off photo proof; masked calling and real chat (Twi and other languages later); batching several orders in one trip; referral bonuses; rider insurance (a business decision).

*Phase 7-B13 notes (handover safeguards).* Two holes in the delivery flow are closed for every delivery a seller requests from now on (`safeguards: true` in `lib/delivery/dispatch.ts`, the only place a real request is made); older records and the built-in samples behave as before. **1. Pickup code.** Each such delivery has a 4-digit **pickup code** (never the same as the buyer's delivery code). The **seller** sees it in the order card **only once the rider has arrived** (so it cannot be read out in advance), with "say this only when you hand over the parcel, in person; never send it in a message", and is warned if the rider typed a wrong code. The **rider** cannot start the delivery with a plain button any more: on the Active screen they type the code in four boxes and tap **Confirm pickup** (`confirmPickup`); the plain `advance` step now refuses at the seller for these deliveries. Same lock as the delivery code (5 wrong tries, then support). GrappStore orders use the same card, so the staff acting as that seller see the code; it is NOT the delivery PIN, which staff still never see. The seller's arrival notification now says to give the code only at handover. **2. Wait before "customer not available".** Before, a rider could report it straight away and still be paid half the fee. Now it is only offered **at the door** and only after **10 minutes** and **2 calls** from the app (`lib/delivery/handover.ts`): Active shows a "Waiting for the buyer · 9:41 left" card with the calls counted (each tap on Call buyer is logged), the option shows greyed with "after the wait and calls" until then, and the store refuses it earlier (`too_early`). When it is reported, support sees a note in the delivery history ("Waited 11 min, 2 call attempts from the app"). Wrong address and "customer refused" stay immediate. Pay rules are unchanged. **Tests:** 11 new (`handover.test.ts`, `useHandoverSafeguards.test.ts`); about 45 older tests now drive the handover through `lib/testing/delivery.ts` (test-only helpers that do what the seller and rider would). *Honest limits:* a tap on Call proves an attempt, not that the phone rang (real call records need the backend); the codes and the rule live in the browser like the rest of the store, so they are real checks for the prototype but only the backend makes them tamper-proof; the buyer is not yet told that the rider is waiting (only the existing "your rider has arrived" alert). *Next from the ideas list:* rate the buyer back (7-B14). Not checked in a browser.

*Phase 7-B14 notes (rider rates the buyer).* A rider can now rate the buyer, built so it is hard to use unfairly (`lib/delivery/buyerRating.ts`, 7 tests; `rateBuyer` in the delivery store, 4 tests). **Who and when:** only the rider who did the delivery; once; never edited or deleted; within 24 hours; for a delivery that was made, or one that failed because of the buyer (not available, refused, wrong address). **What:** 1 to 5 stars and reasons picked from a list (Easy to reach, Ready at the door, Polite, Hard to reach, Address was wrong, Rude, Unsafe place); **no typed comments**, so nothing personal or abusive can be posted; a rating of 1 or 2 stars must name a reason. **Where:** a **Rate the buyer** box on the rider's "Delivered" screen and, for earlier or buyer-caused failed jobs, inside the opened History card (it shows what they gave afterwards). **Who sees it:** a rider sees only an average on the delivery request, "Buyer rated 4.6 ★ by riders (12 deliveries)", or "New buyer" until there are 3 ratings, so one bad day cannot label someone; the **buyer sees their own average** on their Account page ("How riders rate you"), never who gave a rating, with a line that a rating never stops an order or changes the price and that an unfair one can be raised with support. A buyer is identified by the phone number they order with. *Decisions still open (yours):* riders who decline low-rated buyers hurt their own acceptance rate, so whether and how staff review a buyer with many low ratings (and who may remove a rating that was clearly unfair) belongs in GrappDashboard; nothing here blocks or penalises a buyer automatically on purpose. *Honest limits:* ratings live in the browser like the rest of the store, so a rider and a buyer only see each other's ratings on the same browser until the backend. Not checked in a browser.

*Phase 7-B15 notes (demo shortcut for testing).* A rider cannot see the rest of the rider app until staff approve their ID, which blocks a single tester. **What it is:** with the build setting `NEXT_PUBLIC_DEMO_TOOLS=true`, the ID page (`/rider/verify`) shows a "Testing only" box with **Approve my ID now (demo)**. It records an approved ID check for the signed-in rider only (`lib/delivery/demoRider.ts`, 4 tests), marked `decidedBy: demo-shortcut` with the note "Approved by the testing shortcut, not by staff", and the rider's Jobs screen then says **"Demo mode: your ID was approved by the testing shortcut, not by GRAPPlive staff"**, so it can never be mistaken for a real check. **Guard rails:** off unless the flag is set at build time: `next.config.ts` pins the value, so a normal build contains none of the button's code (checked by searching the built files for its text, found only in a build made with the flag on), and the function itself refuses with `off`; only the signed-in rider's own profile, in rider mode (not someone else, not a shopper session); not twice; nothing is deleted; real approvals still go through staff (`RiderIdBoard`) unchanged. **How to turn it on:** locally `NEXT_PUBLIC_DEMO_TOOLS=true npm run dev`; on a host, set `NEXT_PUBLIC_DEMO_TOOLS` to `true` for the Preview environment only (never Production) and redeploy. **Never turn it on for the real site:** anyone using it could skip the ID check. *Honest limit:* like every check in the prototype it is only advice to the browser (anyone with developer tools can edit the saved data), so this changes nothing about real security, which is the backend (phase 8). Not checked in a browser.

*Phase 7-B16 notes (audit: input hardening).* A full sweep of the app found every internal link resolves (78 pages, 70 distinct links), no unsafe HTML patterns, and all the rules and stores type-check, but **probing the stores with bad numbers showed they accepted them**: the screens only checked "more than 0", so a typed `1e999` became Infinity, `10.123` a three-decimal price, `2.5` stock, and the carts took `NaN`, negative, fractional and 1,000,000,000 quantities (a negative quantity would even have cut a checkout total). **Fixed at the data layer, so no screen has to remember** (`lib/validation/limits.ts`, 15 tests): quantities are whole numbers from 1 to 99 (a fraction rounds down, a huge number is cut back, `NaN` or 0 or less is ignored or removes the line) in both the main and the GrappStore cart; the catalog store refuses a product with no name, a name over 120 characters, a price that is not 0.01 to 1,000,000 with at most two decimals, or stock that is not a whole number from 0 to 100,000 (`addProduct` returns "" and `updateProduct` changes nothing), but keeps the 7y behaviour that a lowest offer no longer below the price is quietly dropped; checkout flags a saved cart holding a bad quantity (`bad_quantity`). **The three product forms** (seller new, seller edit, GrappStore new) now use the same check and show what is wrong in words under the form once something is typed, including "the lowest offer must be below the price". 11 new store tests (`useInputHardening.test.ts`). *Found, not changed here:* seven pieces of text below 12px in older shop screens (the GrappStore home stats, the seller storefront, ProductCard badges) and three raw `<a>` tags outside rider code (signup, the buyer's Call rider, Direct MoMo) break the AGENTS.md rules; the PWA manifest still has the old pink `theme_color` and points to icon files that do not exist (they need your chosen logo); a `window.open` to WhatsApp has no `noopener`. Those are the next small patch. Not checked in a browser.

*Phase 7-B17 notes (audit: rules and a guard).* The rule breaks found in 7-B16 are fixed, and a test now stops them coming back. **Fixed:** the three remaining raw `<a>` tags (signup support link, the buyer's Call rider, the Direct MoMo WhatsApp button) are Next `<Link>`; eight pieces of text under 12px are `text-xs` (GrappStore home stats, the seller storefront checklist and notes, the ProductCard badges, and a 7px "Cover" badge on the photo uploader that the first search missed); the WhatsApp `window.open` now has `noopener,noreferrer`; the PWA manifest `theme_color` is the brand orange `#D23F1B` (it was the old pink). **Guard:** `lib/repoRules.test.ts` (6 tests) reads every screen and fails if any `<a>` tag, text below 12px, raw HTML injection (`dangerouslySetInnerHTML`, `innerHTML =`), `window.open` without `noopener`, `target="_blank"` link without `rel`, or a manifest colour other than the brand orange appears, so the next patch cannot quietly break them. The very first run of the guard caught two things my manual search had missed, which is the reason to keep it. *Check on a phone:* the larger text may wrap in the GrappStore home stat boxes and on the small Cover badge. *Not done (needs your input):* the PWA icon files `/icon-192.png` and `/icon-512.png` that the manifest points to do not exist and need your chosen logo; the support WhatsApp number is still empty. Not checked in a browser.

*Phase 7-B18 notes (audit: money).* Checking every sum against exact whole-pesewa arithmetic found **a real rounding bug**: the same hand-written `Math.round(n * 100) / 100` was copied in eight places, and it rounds an exact half a pesewa the wrong way because of floating-point error (3% of GHS 5.50 is exactly 0.165, but the computer holds 0.16499999999999998 and rounded it down to **0.16 instead of 0.17**); it was off by one pesewa on 1,053 of 420,000 commission amounts (about 1 in 400) and on 572 of 20,000 half-fees (0.29 halved gave 0.14, not 0.15). **Fixed once, in `lib/money.ts`:** `roundMoney` rounds to the nearest pesewa, halves away from zero, after removing the floating-point noise; every copy (commission, delivery-fee split, half fee for a failed delivery, rider balance, payout requests, referral value, sale price, checkout shortfall, sales book and offers) now uses it. **Totals are exact too:** price times quantity left crumbs in about 45,000 cases (0.05 x 3 = 0.15000000000000002), which could flip a minimum-order or free-delivery comparison, so `groupTotal`, the seller subtotal, the cart total, the GrappStore checkout and the sale composer total are rounded at the source. **One display format:** `formatMoney` shows whole cedis as 1,234 and anything with pesewas always with two decimals (1,234.50, not 1,234.5); about 40 screens that built "GHS" plus `toLocaleString` by hand now use it. **Proof:** `lib/money.test.ts` and `lib/pricing/moneyRules.test.ts` (21 tests) compare commission over 420,000 amounts, the delivery-fee split (it always adds back to the fee) and the half fee over every amount to GHS 200, and order totals for every price to GHS 20 and quantity to 12, against exact integer arithmetic, and `lib/repoRules.test.ts` now fails if hand-rolled money rounding or `toLocaleString("en-GH")` comes back. **For the backend:** do money in whole pesewas as integers, never floating point; `roundMoney`'s half-up rule is the one to copy. *Check on a phone:* amounts like 1,234.5 now read 1,234.50. Not checked in a browser.
*Phase 7-B19 notes (sums and dispatch).* Sums are now rounded before they are compared with a limit: the rider's held cash (three amounts making exactly GHS 500 added to 499.99999999999994, so the rider was not blocked) and checkout's per-seller subtotal (now `subtotalsBySeller`). `requestDeliveryForGroup` refuses a cancelled, delivered or unconfirmed order. Not checked in a browser.

*Phase 7-B20 notes (cancel after a failed delivery).* An end-to-end test found that an order whose delivery failed could not be cancelled by anyone, so a prepaid buyer had no refund. **Now:** once the parcel is with the seller (confirmed back after a failure at the door, or never picked up), the buyer or the seller can cancel; stock is restored and the order is kept as cancelled. **Refunds:** a failure on the buyer's side (not there, wrong address, refused) refunds the items but not the delivery fee; a seller problem at pickup refunds everything paid. Cash on delivery owes nothing. Requesting a new rider closes the option again. The buyer's cancelled message now says who cancelled and what comes back (it always said "You cancelled this order. Nothing was charged."). Rules in `lib/orders/cancel.ts`. *Not done:* orders already returned before this patch carry no marker and still cannot be cancelled; the kept delivery fee is not counted in statements or revenue; the Instant Confirm charge is still an open decision. Not checked in a browser.

*Phase 7-B21 notes (sales book).* A review found three gaps. **Now:** a sale from a closed day takes a replacement only after it has been corrected, and only one (voiding it allows another). A cash replacement has a tick box, "The customer paid this cash into the till today"; when ticked, the day's expected cash includes it. It starts unticked, because a replacement that only fixes the record moves no money. Sale quantity is capped at 100,000, unit and quick-item prices at GHS 1,000,000, quick-item stock at 100,000 and counted cash at GHS 10,000,000. Days already closed keep their saved figures. Not checked in a browser.

*Phase 7-B22 notes (failed saves).* When browser storage was full or blocked, the write was dropped without a word and the change vanished on reload (§8.2 made sure it did not crash). **Now:** a red bar says the latest changes are not saved; it goes once every affected store saves again. **Not built, on purpose:** a nearly-full warning and refusing photos that will not fit. No one uses the app before the backend, which replaces browser storage for records and photos. An offline sales book would still save on the phone, so keep this warning then. Not checked in a browser.

*Phase 7-B23 notes (how do you sell).* Signup now asks "How do you sell?" with four choices: **I have a shop** (new, `walk_in_shop`), **I sell online** (the old `shop` value, so existing sellers stay online), **I sell small small**, **I sell other people's goods**. It can be changed at `/storefront/selling` (Back office, owner only). **Next:** the walk-in shop's own screen (7-B24: tap to build an order, own items, never shown to buyers, owner-only price changes), then owing, then nearby orders on foot or bicycle. Until then the choice changes no screen except the signup commission line. Not checked in a browser. **Follow-up:** the large drawings were replaced after a phone check by small icon cards, styled like the dashboard's Storefront, Back office and Promote; the explaining line shows under the cards once one is picked.

*Phase 7-B23b notes.* The owner tried the illustrated cards on a phone and wanted them to match the dashboard's Storefront, Back office and Promote cards. **Now:** four small icon cards, two per row, with the chosen one's description underneath. The drawings are gone.

*Phase 7-B24 notes (walk-in till).* A seller who chose **I have a shop** now gets their own dashboard (Start order, today's cash and MoMo, running low, and small cards), with Home, Sell and Items as the tabs. **`/sales/sell`:** tap **+** and **−**, optional change for cash, Cash or MoMo; the first sale opens the day; items can be added on the spot; best sellers come first; no price editing. **`/sales/receipts`:** send again or void. **E-receipt:** a picture shared from the phone, or WhatsApp text where pictures can't be shared; not a tax receipt. **`/sales/ready`:** price the common items. It sells sales-book quick items only, so nothing reaches buyers. Close day, past days and attendants are the existing screens. **Not yet:** marking attendant-added items for the owner; money out, customers and owing (7-B25); nearby orders (7-B26). Not checked in a browser.

*Phase 7-B25 notes (money out, customers, owing).* **Owing:** a fourth button on the till saves the sale against a customer; it counts as a sale, not as cash. **Customers & owing** (`/sales/customers`): add a customer, see balances, take a part or full payment (cash or MoMo), send a WhatsApp reminder. A payment can't exceed the balance. **Money out** (`/sales/money-out`, owner only): amount and reason. Cash debt payments add to the expected cash and money out subtracts from it; both can be struck out while the day is open and are never deleted. Owing was deferred in 7o and is now built. Not checked in a browser.

*Phase 7-B26 notes (nearby orders).* On the till, **Send nearby** saves the order against a customer with the shop's own delivery charge (empty means free). `/sales/nearby` shows what is on the way, with the landmark, a WhatsApp message of the total, **Cash / MoMo / Owing** on delivery, and cancel. It becomes a sale only on delivery, at the prices agreed when sent; stock is not held before then. The shop types in call and WhatsApp orders; customers sending their own request needs the backend. No rider, no app commission. Not checked in a browser.

*Phase 7-B29 notes (messages and attendants).* "Nearby" is now **To deliver**. **Paste message** or **Record** (30 seconds, the shop's own voice) makes a waiting request; **Add the goods** pins it on the till, and it travels with the order. Audio is kept in IndexedDB and deleted when the order is delivered or cancelled, or the request is closed (the record stays); pasted text stays on the order. Nothing is turned into items automatically. **Attendants:** the Team screen now has the switch bar and returns to the shop's home; attendants no longer see the owner-only ready-list link. Not checked in a browser.

*Phase 7-B30 notes (attendants and receipts).* The walk-in shop has its own Attendants screen: your PIN once, name and PIN for each helper, **Give phone** to hand over, remove. Online sellers keep the Team screen. Receipts now show **Served by** (the owner shows as "Owner") and **Buyer** when known: a saved customer on owing and delivery sales, or an optional name typed before sending. To change a forgotten attendant PIN, remove them and add them again. Not checked in a browser.

*Phase 7-B31 notes (walk-in shop adjustments).* **Sellers:** two choices, shop or online; the individual and reseller cards are gone (no feature stood behind them; accounts that had one behave as online sellers). Services stay an idea for later, as a private job book. **Attendants:** tabs Sell, Receipts, My work; they can use the ready list. Items they add sell at once and show under **New items to check** until the owner accepts or removes them, on the shop phone (from the owner's own phone needs the backend). **Delivery:** sending keeps you on the till; paste and record sit behind "Order came by message?"; delivered orders offer a receipt. **Reports** (`/sales/report`): today, 7 or 30 days; the owner sees the shop, an attendant only their own work. **Handover:** with a day open, the cash must be counted before the phone changes hands; the expected figure is hidden while counting. The screens enforce this; the server must later. Not checked in a browser.

*Phase 7-B32a notes (offline till).* `public/sw.js` (written by hand, no new package) keeps the shop's screens and the app's files on the phone; only the till registers it, so buyers never get it. The first visit needs data; later visits with data refresh the copy. On a weak signal a kept screen shows after 3 seconds. The shop home says **Ready to sell with data off** once every screen is kept. A new `/sales` screen must be added to `SHOP_PAGES` (a test fails if not). Past days and corrections of a single day open offline only if opened before. Buying screens still need data. Checked in headless Chromium at 375px with the server stopped: opened the till, sold for cash and owing, opened each card, reopened. Not checked: a real phone, iPhone Safari, the attendant flow offline, a weak signal in a browser. Offline is not a backup: the records are still only on that phone.

*Phase 7-B32b notes (credit).* **I sell on credit** (Customers, owner only) is off for a new shop and on for one that has sold on credit before. Off hides Owing; old debts can still be collected. **Attendants** give credit only to customers the owner approved with a limit, up to what is left of it, including when a delivery is left owing (checked when it is delivered; goods still on the way are not yet debts). The owner is not held to limits. Putting right a closed day's sale is not new credit. **Pay by** is one optional date per customer, shown as late after it passes and cleared once the balance is paid. **Send balance on WhatsApp** opens the customer's number when it is usable; the shop sends it. Still open: an attendant can void their own owing sale the same day (it stays in the book, marked voided). The rules are in the browser; the server must enforce them later.

*Phase 7-B32c notes (MoMo, alerts, reorder).* **Credit sales** can be voided only by the owner. **MoMo:** on the till, MoMo asks for the SMS reference or **No SMS yet**. Receipts say the reference or **not confirmed**; unconfirmed sales and debt payments are listed on Receipts (deliveries and debt payments start there). A reference is added once and cannot be used twice. It is what the shop typed, not proof of payment. **Alerts:** a bell on the shop home, owner only, no sound: one running line per attendant per day, items they add, and short counts at handover or close. Running lines are dropped first when the inbox is full. They are seen only on the shop's phone until the backend; push can come then, and SMS only for serious things. **Customers:** **Order again** puts their last order on the till at today's prices (only sales tied to a customer: owing, deliveries, and later reorders), and **Ask on WhatsApp**. Checked in headless Chromium with the server stopped; not on a real phone. *Found, not changed:* items with no stock count show "Stock was lower than sold".

*Phase 7-B33 notes (restock and profit).* **Restock** (My items, owner only): how many arrived and the total paid; the app keeps the **latest** cost of one (chosen over an average: easier to follow, less exact when prices move). **Paid with cash from the till** records money out, so the count still matches; striking it out in Money out takes the stock and cost back. Cost can also be typed under Edit, and is never required. Each sale keeps its cost when sold. **Profit** (Reports): sales with a known cost, less that cost, plus delivery charges, less money out that was not a restock. Sales with no cost are shown as left out. Credit sales count whether paid or not. "Stock was lower than sold" now shows only for counted items (older entries no longer show it). *Found, not changed:* Reports ignore later corrections to closed days.

*Phase 7-B34 notes.* The receipt now shows as soon as a sale or delivery is saved; sending it is still one tap. **Reports** has an **All sales** table (name, amount, payment, items, time, seller), filtered by payment, with an **All** period. Reports now leave out corrected sales and count their replacements. **No pink:** the soft brand tint is grey, and pink accents and faint red overlays are gone (product colours and photos are unchanged). **Offline:** the shop home now says why it can't work offline (`npm run dev`, no https, no browser support), and opening the bare address with no data goes to the shop. Offline does not depend on the backend. A report that it did not work has not been explained yet.

*Phase 7-B35 notes (reports).* One **Days** card (Today, 7, 30, All) drives the page. Cards stay closed until tapped: **Summary** (opens to each sale: buyer, items, amount, payment, time, served by), **Profit** with who sold, **Items** (best sellers, running low at 5 or fewer, not selling), **Debts** (today's balances and pay-by dates, not tied to the chosen days), **Money** (money out with reasons, cash counts). **Send summary on WhatsApp** sends the figures; the shop picks who to send to. Attendants see their own Summary, Money counts and message only: no profit, debts, items or money out. A buyer's name shows only if it was entered.

*Phase 7-B36 notes (backup and losses).* **Backup** (owner): saves the shop's records as one text file to share or download; the shop home reminds after a week. **Restore** works only when the phone has no shop records, so it never writes over any; records are moved under the new phone's shop. PINs, attendants' sign-ins, voice notes and alerts are not in the file. The file holds customers' names and numbers and is not encrypted. **Remove stock** (My items, owner, counted items): damaged, expired or used at home. It comes off stock and, where the cost is known, off profit. Reports lists them with **Undo**; nothing is deleted.

*Phase 7-B37 notes (promotion).* **My items:** an optional photo per item, cut square and kept in IndexedDB (not in the backup). **Promote** (owner): up to 3 items with promo prices, headline, last day, phone and landmark, drawn as a 9:16 picture to share. The till still charges the normal price. **Customers:** **Send offer** (while the offer is running) and **Invite a friend** open WhatsApp with text the shop sends itself; the picture is not attached. **Sent by** on the receipt records, once, which customer sent the buyer; Reports totals it. It relies on the seller's word; rewards are given by hand.

*Phase 7-B38 notes (online promotion).* **Status poster:** up to three live products. One keeps the large layout and links to the product; two or three link to the shop. **My storefront > share:** a WhatsApp message with the shop link for customers to pass on (counted under WhatsApp with other tagged links). No per-customer referral record for online sellers: the Customers list is still sample data, because orders don't create customers, so it waits for the backend.

*Phase 7-B39 notes (two books).* The account's type now chooses the book: **I have a shop** has its own sales, items, customers, debts, cash and reports; online selling has another. App orders and app products belong only to the online one. Switching type under Selling switches books; nothing is deleted. The team and PINs stay with the account. On update, existing records went to the shop book for accounts set to shop at that moment, and stayed in the online book otherwise; records of an account that had used both could not be told apart. Alerts still share one inbox per account. A backup holds the open book only. The server must keep the same two books.

*Phase 7-B40 notes.* **My shop | Selling online** at the top of both seller homes (owner only) switches book in one tap. **Settings** (`/settings`): that switch, shop name, credit, attendants, backup, notifications, legal pages, buying/selling and sign out; attendants can't open it. **Scan** now reads real QR codes with the browser's own reader and opens only this app's shop and product links; browsers without the reader (iPhone Safari) are told to use the camera app. Not tried with a real camera. Photo search is still a simulation.

*Phase 7-B41 notes (settings).* **Settings** is for everyone: appearance (**Dark** by default, Light, Follow phone), text size (Normal or Large), which kinds of alert to show, space used, how to install, legal pages, account and sign out. Sellers' business choices moved to **Business settings**. Dark mode changes the colour values in `app/globals.css`; `.keep-light` keeps QR codes and the like white, and shared pictures stay light. A new white surface gets dark by itself. No Help entry (no support number yet), no data saver (it would not save anything yet) and no language choice (no translations).

*Phase 7-B42 notes (switch only for both).* **My shop | Selling online** shows only when the account has both. The owner says so in **Business settings** (**I have both a shop and online selling**); until then it is on for an account with sales, items or customers in both books. Turning it off hides the switch and stays on the current side; the other book is kept. **Selling preferences** can still change the account's type.

*Phase 7-D1 notes (GrappDashboard stage 1).* **What it is:** the staff back office now has its own area, `/grappdashboard`, with no shop bar, no shopper sign-up prompt and no buyer account. It is full width (the shopper app stays in its phone-width column: `components/system/AppFrame.tsx`). **Screens:** Overview (the four headline numbers and what is waiting), then the nine boards moved in unchanged and grouped by job in a side menu: Support (Orders), Operations (Deliveries, Riders), Trust (Seller checks, Rider IDs), Money (Cash, Disputes and refunds, Revenue, Pricing), plus Notifications and a GrappStore group linking to Fulfillment and Add product (those stay in GrappStore: fulfillment is `sell`-gated shop work). The menu is one list (`lib/dashboard/nav.ts`) that also drives the page titles. On a narrow screen the menu is a drawer. **Sign-in:** `/grappdashboard/sign-in` grants only the staff permission (no phone code, no shop mode); the passphrase is the same speed bump as before and says so on the screen. **Sign-out:** a Sign out button and an automatic sign-out after 15 quiet minutes (`lib/dashboard/idle.ts`), because tablets may be shared; it drops only the staff permission (`revokeRole` in `useAppStore`) and leaves any shopper session alone. **Own identity:** its own name, placeholder icons and home-screen manifest (`public/grappdashboard.webmanifest`), and `noindex`. The icons are placeholders until a real mark is chosen. **Old addresses:** `/grappstore/ops`, `/grappstore/ops/notifications` and `/grappstore/staff-access` redirect (temporary, `lib/dashboard/redirects.ts`). **Shopper screens:** the two staff links are gone from the GrappStore Account page; a test (`lib/dashboard/separation.test.ts`) fails if any shopper, seller, rider or store screen links to the dashboard. Staff notifications now link to the dashboard. *Not done (stage 2 and later):* the single work queue with timers, the 360-degree order screen, the seller catalog audit queue, roles beyond the one staff permission, a real second step at sign-in, and everything that needs the backend. *Honest limits:* like every check in the prototype, the staff permission is only advice to the browser, and the passphrase is in this public repo, so nothing real may sit behind it (§17). The service worker the till registers does not keep dashboard screens: they are not on its list. Not checked on a real iPad or Android tablet, and not checked in a browser.

*Phase 7x notes (more shortcut icons, one card).* The icon row under the Home cards is now: Reels, Categories, Track orders, Messages, Customer service, Payments, Wishlist, Following, Rewards (it scrolls sideways). Every icon that has a link opens a page that exists (a test checks it), and **Payments** is greyed out and says "Soon" because there are no saved payment methods yet (checkout pays with mobile money), the same way Account marks things that are not built. **Reels** opens Discover and replaces the old Live icon (Discover holds both reels-style posts and lives, and the Live card sits just above). **Messages** opens the notifications page (order updates), because there is no chat yet. **Customer service** opens a WhatsApp chat once `SUPPORT_WHATSAPP_NUMBER` is set in `lib/config/support.ts`; until then it opens GrappStore's support page, which only covers GrappStore. GrappStore and Verified were taken out of the icon row, because they are now **one card** (two halves, GrappStore with its orange store icon and GRAPP Verified with its dark shield, so they are still told apart) in the place of the two separate banners. *Not done:* a real payments page; a real chat; a general (not GrappStore-only) support page.

*Phase 7-B43 notes (fixes).* **Icons:** the manifest named two files that did not exist. The app's own mark is now drawn as 192 and 512 icons, a maskable one for Android, an iPhone home-screen icon and the tab icon. **Offline start:** the installed app starts at `/home`, which is not kept, so with no data it showed "No data". On a phone that keeps the shop, `/home` and `/` now open it when there is no data or no answer in 3 seconds; with a good signal nothing changes. **Photo search** is hidden (it only showed fixed matches); its address goes to GrappStore. **Checkout:** "Choose an area" left checkout for Home; it now opens the area list where the buyer is. *Checked in headless Chromium:* offline start with the server stopped, and the three payment options and GrappStore through to the order list. *Not checked:* a real phone; iPhone Safari.

**Phase 8 — Backend readiness**
- The database design, written from the existing types: money as whole pesewas,
  product-or-service, seller handle and type, audit fields, payout hold dates.
- A list of everything that waits for the backend.

**In parallel, no code:** a hand-run pilot of neighbourhood shops (10 to 15 shops
in one or two dense areas, orders by WhatsApp); check the FDA, alcohol-age and
data-protection (voice recordings) questions.

**Waits for the backend:** voice and in-app request threads, real shop links,
doorstep scan-to-pay and payment links, rider tracking, ID checks, SMS and MoMo
payouts, partner couriers, and food and services (pre-order food from
FDA-permitted vendors only, later).

**Decisions needed before the backend starts**
1. Register GRAPPlive as a business and pick a licensed payment provider.
2. Pick the hosted stack.
3. Should a seller who owes commission be billed, or only have it netted off payouts?
4. Should the Instant Confirm service charge be refunded on a cancelled or refunded order?
5. Should riders hand GRAPPlive's delivery share back in cash, or have it netted off earnings?
6. What commission, if any, applies to neighbourhood shops?

**To revisit after the phases, before the backend** (collected from the notes above;
look into each one)
- *Checkout:* a changed-price notice (the cart stores no price to compare); the
  seller's real MoMo number shown to the buyer (needs the backend); an automatic
  cancel when a Direct MoMo seller never confirms; GrappStore's own checkout page.
- *Accessibility and home:* images (the Today's Market placeholder and the grey live
  tiles were removed in phase 7v); labels on forms other than the delivery form; the other small tap
  targets (cart buttons and similar); a screen-reader test.
- *Orders and audit:* archive products instead of deleting them; apply the
  never-delete rule to requests once they exist (the sales book already follows it); record the
  authenticated user as the actor once there is a backend; whether a staff void of a
  paid delivered order should create a refund automatically (it does today).
- *Verification:* photo of the ID and a selfie once the backend can store them
  securely; an automatic Ghana Card check through a provider (confirm the current
  rules for Ghana Card checks first); expiry and re-verification; a "Top seller"
  badge from the shop health score; whether buyers should see the score.
- *Store tools:* per-colour stock; automatic cancel for unconfirmed orders so reserved
  stock comes back; restocking on a refund after delivery; a per-product low-stock level;
  stopping `placeOrder` itself for a shop on holiday; pausing live sessions during a
  holiday; scheduled and shop-wide sales; grouping the dashboard cards.
- *Delivery status:* a real time on every order status change (not just display text), so a
  seller's own deliveries get the same countdown; tune the late and quiet limits with real
  trips; tell the seller and staff when a delivery is late; "your rider is 2 km away" and an
  in-app map once there is live location; status messages by SMS or WhatsApp.
- *Rider ID:* real ID and selfie checks through a provider once there is a backend, with the
  photos kept in private storage and a retention rule decided with the data-protection check
  (the browser-only photos and the removal after a decision are the prototype version of
  this); a second staff member for approvals; ID expiry and re-checks; vehicle papers;
  limiting repeated applications; showing "ID verified" on the seller's screens and the job
  offer too.
- *Browser support:* the app uses modern web features (Tailwind 4 expects Chrome 111,
  Safari 16.4 or Firefox 128, or newer), and older Android phones are common in Ghana.
  On one older phone the GrappStore quick actions sheet stayed open over the bottom bar,
  because it hid itself with a CSS property that browser doesn't know (fixed for that
  sheet; it now also hides with `visibility`, which every browser understands). Decide
  the oldest browsers GRAPPlive supports, try each release on an old low-cost Android
  phone, and when someone's browser is too old tell them kindly to update it (a short
  notice, not a broken page).
- *Shop links:* a QR code (decide on `uqr`); sellers stored on a server, so handles and
  public shop pages work for everyone and not only the sample sellers (and the 3-changes-
  a-month limit is enforced there); previews and source tags for live-session links;
  counting visits as well as orders; a view that puts the sales book's sources next to the
  app-order sources; keeping the reserved-word list up to date as routes are added; setting
  `NEXT_PUBLIC_SITE_URL` once there is a real domain.
- *Maps:* let a seller save the exact spot of their shop so riders get a pin instead of
  a search; remember which map app a rider prefers.
- *Sales book:* a service worker so the app opens with no signal, and a real upload of
  waiting entries once there is a backend; attendants signing in on their own phones with
  roles enforced by the server (the PIN is only a lock for a shared phone); locking shared
  screens such as notifications for attendants; "on credit" sales and who owes what;
  linking sales to the Customers list; receipts; counting cash by notes and coins, and a
  blind count (the attendant doesn't see the expected cash first); setting a sale's time
  on screen for entries written later; stopping stock counting on a quick item; whether
  an owner should be able to set an opening float other than the last count without a note.
- *Payouts and reviews:* a shorter hold for verified sellers; a buyer reminder when
  they haven't said if they're happy; real reviews on the seller storefront and a
  seller rating; seller replies to reviews and a way to report one.
- *Seller side data:* any other seller screen still showing the demo shop's sample numbers
  to every seller (analytics is done, 7t); a way for a seller to change their type.
- *Money decisions:* bill a seller who owes commission, or only net it off payouts;
  refund the Instant Confirm service charge or not; how riders hand back GRAPPlive's
  delivery share; orders delivered before commission stamps don't appear on statements.
- *Testing:* an automated browser smoke test of the main screens for each role (phase 6a
  was walked with throwaway Playwright scripts that are not in the repo). During
  phase 4 a render loop crashed the product page while every unit test passed; it was
  only caught by opening the page in a browser.

---

## 17. GrappDashboard — a separate staff and support app (proposal)

*Added after reviewing the blueprint v6 (Figures 4A and 5A to 5C). **Decided:** staff and
customer-service tools should not live in the customer app; they belong in a separate
app, called **GrappDashboard**, for support agents and operations. **Everything else
below is a suggestion to think over; nothing is built.***

**Where staff tools are today (checked).** The Ops hub at `/grappstore/ops` (§12) has
nine tabs: Deliveries, Cash, Disputes, Orders (audit), Verification (sellers), Rider
IDs, Riders, Revenue and Pricing (nine boards in `components/ops/`, about 1,340 lines).
Around it: `/grappstore/staff-access`, `/grappstore/fulfillment`, `/grappstore/scan`.
`/grappstore/inbox` is a customer-facing help page, **not** an agent inbox. The staff
role is still a passphrase (§12), so none of it is real access control yet. So a good
part of Figures 5A to 5C already exists, inside the shop's route group.

**How the blueprint maps onto it**
- *5A left, ID verification queue:* exists (Verification and Rider IDs tabs, approve or
  reject with a note). Missing: the selfie-match score and "request reshoot".
- *5A right, escrow override (force release / refund the buyer's wallet):* not built.
  There is no escrow ledger or wallet until the backend; today's refund handling is the
  Disputes tab ("mark as refunded").
- *5B left, seller catalog and store audit queue:* not built (pending / flagged /
  verified listings, a restricted-items check).
- *5B right, buyer CRM, VIP tags and voucher dispatch:* not built. Needs buyer profiles
  and tags (backend) and a voucher system.
- *5C, desktop control center and 360-degree dispute monitor:* partly. The Orders audit,
  Disputes and the delivery timeline hold the pieces; they are not one screen, and the
  layout is phone-first.
- *4A left, support inbox with SLA countdowns and one owner per conversation:* not
  built. Needs real-time chat (backend). *4A right, the order-pinned chat,* has a
  customer side (in the buyer, seller and rider apps) and an agent side (here).

**Why a separate app**
- *Security.* ID photos and selfies, escrow overrides, refunds and delivery PINs need
  their own sign-in, per-role permissions and an audit log, and should not ship in the
  customer bundle or share its domain and session.
- *Who and where.* Agents work at a desk; riders, sellers and buyers are on phones. The
  blueprint already draws a desktop control center, so a phone-only "Admin tab" inside
  the customer app is not needed if the dashboard also works in a phone browser.
- *Clarity.* GrappStore is the official shop. Staff tools under `/grappstore/` make it
  look as if they belong to the shop.

**The limit to plan around.** The app saves everything in each browser. A dashboard on
a different web address could not see the buyer's, seller's or rider's data until there
is a backend, so splitting it into its own site now would show an empty dashboard and
break the end-to-end demo.

**Suggested approach, in three stages**
1. *Now (frontend only): draw the boundary inside this project.* A separate area at
   **`/grappdashboard`** (`/dashboard` is already the seller's page) with its own layout
   and menu, desktop-first and usable on a phone. Move the Ops hub, staff-access,
   fulfilment and scan out of `/grappstore/*`; keep the `grapplive_staff` gate; no links
   to it from buyer, seller or rider screens. GrappStore becomes the shop only. Old
   `/grappstore/ops` addresses could redirect for a while.
2. *Still frontend:* add what needs no server: the seller catalog audit queue, the
   selfie-match view and "request reshoot", and one 360-degree order screen that reuses
   the existing timelines.
3. *Backend phase:* lift it out as its own site (own domain, staff accounts with
   two-step sign-in, per-role permissions, an audit log), sharing the rules and types
   through a shared package or a monorepo. Build the support inbox and escrow override
   then, with real chat, the wallet ledger and buyer tags.

**Roles (to decide; today it is all-or-nothing).** Suggested: *support agent* (see
orders, chat, small disputes), *support lead* (assign, SLA, overrides with a reason),
*operations* (deliveries, riders, cash), *KYC reviewer* (seller and rider IDs),
*finance* (cash, revenue, pricing, refunds), *admin* (staff accounts and settings).

**Rules to carry over**
- A delivery PIN is never shown to staff or posted in a chat. The blueprint's Figure 4A
  shows the PIN on the pinned order card and the buyer typing it into the thread; that
  would let a rider or an agent confirm a delivery that never happened. Staff can only
  release or refund through the escrow override, with a reason.
- Every staff action records who, the previous state, the new state and a reference
  (AGENTS.md §33); overrides need a reason.
- ID photos, selfies and voice recordings are viewable only by the role that needs them,
  and each view is logged. The data-protection questions (§16, voice recordings) must be
  answered before real documents are stored.

**Status (31 December 2026).** Stage 1 and most of stage 2 are built (phases 7-D1 to 7-D17, §16); the selfie-match view and "request reshoot" are still to do. The longer role list on the Staff screen is a proposal to agree later. Findings from reading the staff code, kept here for the next stages: `/grappstore/scan` is the customer's Scan & shop demo, not a staff tool; fulfillment is gated by the `sell` role (GrappStore packs its orders like a seller) and stays in GrappStore with Add Product; the staff passphrase is in this public repo, so real staff accounts with a second step must replace it before any real data exists; and the logged guarantor reveal (phase 7-B10) is the pattern the dashboard's audit log should extend to ID photos, refunds and overrides.

**Open questions**
1. First version: suggested = stage 1 plus the seller catalog audit and the 360-degree
   order screen; the support inbox and escrow override wait for the backend.
2. The role list above.
3. The site name or domain for the later separate deployment.
4. Do fulfilment (packing the official store's orders) and the barcode scan belong in
   the dashboard, or in a store-staff area of GrappStore?
5. Staff sign-in now (a passphrase, as today) and later (email or phone plus a second
   step).
6. Phone support: responsive web only, or a separate staff phone app much later?
7. Keep old `/grappstore/ops` addresses as redirects, or remove them?

**Patch numbering.** The sandbox working from the blueprint numbers its patches **7-B1,
7-B2, ...**, so they cannot collide with the 7a, 7b, ... 7aa, 7ab, ... sequence of the
other sandbox. GrappDashboard patches are numbered **7-D1, 7-D2, ...** so they do not collide with the 7-B
numbers. Stage 1 is **7-D1** (built); the rest of stage 2 is next.

---

## 10. Test coverage

### 10.1 ✅ Resolved — zero automated tests existed until this pass
Every fix logged as ✅ in this document up to this point was verified by
reading the code and running a manual `next build` — real verification,
but it only holds up for one continuous session by one careful reviewer.
It doesn't survive a team, a gap of months, or someone who didn't read
the reasoning in this document touching the code later. Good
documentation of *why* a decision was made (this file) isn't the same as
*enforcement* that it stays true.

Added Vitest + 37 tests (45 now), scoped deliberately to pure business-logic in
the stores this session actually built or changed — not component/UI
tests, which need heavier setup (testing-library, DOM rendering) for
lower return at this stage:
- `lib/utils/safe-storage.test.ts` — the §8.2 guarantee (a storage
  failure degrades, never throws).
- `lib/store/useCatalogStore.test.ts` — the §2.2 status/stockCount
  normalization rule, in both directions.
- `lib/store/useSellerIdentityStore.test.ts` — the §1.1
  demo-seller-inheritance rule, specifically the actual bug it fixes (a
  second phone must not inherit the first seller's identity).
- `lib/store/useCustomersStore.test.ts` — tag/notes correctness, and that
  `partialize` is actually excluding selection UI state from what's
  written to storage, not just configured to look like it does.
- `lib/store/useStoreProfileStore.test.ts` (added later, 8 tests) — the
  per-seller storefront profile: seeding, isolation between sellers, and
  the migration from the old single-seller shape.
- `lib/store/useRefundsAndDisputes.test.ts` (21 tests) — cancelling (buyer and
  seller), refunds and who owes them, and the dispute lifecycle.
- `lib/notifications/refundNotifications.test.ts` (13 tests) — who is told about
  cancellations, refunds and disputes, and the support attention rules.
- `lib/notifications/wire.test.ts` (22 tests) — the inbox (separate per
  person, read marking, the cap) and the watcher: who is told at each step of an
  order, a delivery, a scheduled job, a failure, support actions and cash.
- `lib/delivery/staffOps.test.ts` (24 tests) — the stuck-delivery rules, the
  who-did-what timeline, staff reassign / cancel / confirm, cash dispute
  resolution, rider suspension and the overview counts.
- `lib/store/useScheduledDelivery.test.ts` (24 tests) — delivery-day helpers
  and scheduled delivery: claiming, several stops in a day, starting only on
  the day and one at a time, per-stop pay, handing back and cancelling.
- `lib/delivery/failedDeliveryPay.test.ts` (7 tests) — half-fee pay for
  failed deliveries: when it's earned, when it isn't, COD, and timing.
- `lib/mock-data/deliveryFees.test.ts` (9 tests) — who pays by payment
  mode, fees on order groups, rider pay, the COD cash split and earnings
  not paying a kept fee twice.
- `lib/store/useDeliveryLifecycle.test.ts` (21 tests) — cancelling (seller,
  rider, buyer), the parcel-return trail, cash disputes and the cash limit,
  and skipped/re-sent offers.
- `lib/store/useDeliveryRating.test.ts` (8 tests) — rating a delivery
  (once, only the buyer, 1–5 whole stars, running average) and the
  counting-down ETA.
- `lib/mock-data/deliveryPin.test.ts` (9 tests) — the location pin:
  validity, counting as an address, cleaning, the directions link, the GPS
  helper (fresh high-accuracy fix, each failure reason) and pin -> delivery.
- `lib/mock-data/deliveryDetails.test.ts` (12 tests) — digital address
  normalising/validation, the name + (address or landmark) rule, details
  carried order -> delivery, and saved per phone.
- `lib/store/useCashLedgerStore.test.ts` (13 tests) — COD: the cash a
  delivery collects, the held -> pending -> settled trail and who may do
  each step, the cash limit, earnings by period and cash-out.
- `lib/store/useDeliveryStore.test.ts` (19 tests) and
  `lib/store/useRiderStore.test.ts` (2) — dispatch: offers, acceptance
  races, the checked trip flow, OTP completion and lock-out, failures and
  re-requests, order sync, and buyer contact captured at checkout.
- `lib/store/useLiveSessionStore.test.ts` (7 tests) — per-seller live
  sessions: isolation, clearing, rescheduling, and the migration from the
  old single-session shape.
- `lib/store/usePayoutsStore.test.ts` (10 tests) — per-seller payouts:
  seeding, a new seller never seeing the demo seller's balance, isolation
  of payout requests and MoMo changes, first-number vs cooling-off, and
  the migration from the old flat shape.

`npm test` runs the suite once (CI-style); `npm run test:watch` for active
development. *Commit: "Add a test suite — Vitest, 37 tests across the
logic built this session."*

**Not yet covered, real gaps:** component/UI tests (nothing rendering an
actual page or form yet — a regression in, say, the product image
uploader's slot logic wouldn't be caught by anything here), the
seller-ownership checks added across `/products/[id]` and
`/customers/[id]` (that a mismatched sellerId correctly returns "not
found"), and no CI wiring yet — these tests only run when someone
remembers to run `npm test` locally, which is the same "depends on a
careful human" problem this section exists to start moving away from.

*Phase 8-0 notes (backend proof).* Customer app API only: test phone sign-in, shop sales saved once and read back by their own shop, own PostgreSQL. App screens are not connected yet.

*Phase 8-1 notes (till upload).* New sales are copied to the server after the owner signs in on Backup. Voids, corrections, stock and debts are not sent. Not checked on a real phone.

*Phase 8-2 notes (cancelled sales).* A cancellation is sent after its sale and kept beside it. Corrections, stock and debts are not sent. Screen not checked on a phone.

*Phase 8-3 notes (corrections).* Corrections of closed days and replacement sales are sent. Stock and debts are not. Screen not checked on a phone.

*Phase 8-4 notes (backup on a computer).* Computers download the backup file; touchscreens still share it. Not checked in Safari or on a phone.

*Phase 8-5 notes (customers and debts).* Customers and debt payments are sent. Stock is not. Screen not checked on a phone.

*Phase 8-6 notes (online copy).* The backup file is sent daily, 7 days are kept, and an empty till can restore it. Screen not checked on a phone.

*Phase 8-7 notes (listings and support login).* Online listings are sent; buyer screens do not read them yet. grappdash_app is read only. See docs/SHARED_DATABASE.md.

*Phase 8-8 notes (buyers see listings).* Listings from other phones can be seen and searched, not yet ordered. Seller pages for them are not built. Not checked on a real phone.

*Phase 8-9 notes (placing orders).* Cash on delivery, one listing per order, server price and stock. Orders cannot be accepted or cancelled yet. Not checked on a real phone.

*Phase 8-9 and 8-10 notes (orders).* Cash on delivery: order, accept, send, delivered, cancel. No rider or delivery code yet. Not checked on a real phone.

*Phase 8-11 notes (no demo seller at signup).* New signups are their own empty seller. An account already made as the demo stays as it was.

*Phase 8-12 notes (passwords and one sign-in).* Test code 123456 for any number on a development server only. No SMS yet. Signing in now needs the backend.

*Phase 8-13 notes (no sample orders or money).* Samples show only in tests or with NEXT_PUBLIC_SAMPLES=1. Sample products, sellers and live sessions still show.

*Phase 8-14 notes (staff and audit).* Tables, second-step helper and rules for the Staff API. The dashboard still signs in with the passphrase until that API is built.

*Phase 8-15 notes (delete account).* Password and code, 14-day wait, keep by logging in. Run scripts/erase-deleted.sql daily. No alerts until SMS.

*Phase 8-16 notes (freeze account).* Support lead, fraud or admin can freeze; unfreezing removes the old password. Dashboard buttons still needed.

*Phase 8-17 notes (staff order actions).* Cancel, or correct delivery details, with a reason and an audit row. No money is moved. Dashboard buttons still needed.

*Phase 8-18 notes (staff code off for testing).* STAFF_SKIP_CODE=1 skips the authenticator under npm run dev only.

*Phase 8-19 notes (staff roles and audit names).* Database only. The Staff API must still read staff_roles and enforce the 15-minute idle limit.

*Phase 8-20 notes (no sample products or sellers).* Samples show only with NEXT_PUBLIC_SAMPLES=1. GrappStore content is unchanged.

*Phase 8-21 notes (seller pages).* Other phones' sellers have a page listing their items. Only the newest 50 listings overall are loaded.

*Phase 8-22 notes (several items).* Cash orders placed together, all or nothing. Each item is accepted or cancelled alone.

*Phase 8-23 notes (order alerts).* Shown only while the app is open, checked every 30 seconds. No sound or closed-app alerts yet.

*Phase 8-24 notes (support).* Customer screen and staff actions. Replies show only when the screen is open. Dashboard inbox still needed.

*Phase 8-25 notes (tags and vouchers).* Vouchers are seller-paid, last 30 days, once per buyer. Dashboard tag buttons still needed.
