// Server-side checks. Nothing from the phone is trusted.

export function normalisePhone(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const d = input.replace(/[\s+-]/g, "");
  if (/^0\d{9}$/.test(d)) return "233" + d.slice(1);
  return /^233\d{9}$/.test(d) ? d : null;
}

// TEST_PHONES="233200000001=123456,233200000002=654321". Off unless ALLOW_TEST_PHONES=1.
export function testCodeFor(phone: string, env: Record<string, string | undefined>): string | null {
  if (env.ALLOW_TEST_PHONES !== "1" || env.VERCEL_ENV === "production") return null;
  // Development only: one fixed code for any number, so new sign-ups can be tried.
  if (/^\d{6}$/.test(env.TEST_ANY_CODE ?? "")) return env.TEST_ANY_CODE!;
  for (const pair of (env.TEST_PHONES ?? "").split(",")) {
    const [p, code] = pair.trim().split("=");
    if (p === phone && /^\d{6}$/.test(code ?? "")) return code;
  }
  return null;
}

export type CleanSale = {
  id: string;
  soldAt: Date;
  payment: string;
  totalPesewas: number;
  replacesId: string | null;
  customerId: string | null;
  lines: { itemKey: string; name: string; quantity: number; unitPricePesewas: number }[];
};

const pesewas = (ghs: unknown) =>
  typeof ghs === "number" && Number.isFinite(ghs) && ghs >= 0 && ghs <= 1_000_000 ? Math.round(ghs * 100) : null;

export function cleanSale(body: unknown): CleanSale | null {
  if (!body || typeof body !== "object") return null;
  const s = body as Record<string, unknown>;
  if (typeof s.id !== "string" || !/^[\w-]{6,64}$/.test(s.id)) return null;
  if (typeof s.soldAt !== "number" || !(s.soldAt > 0) || s.soldAt > Date.now() + 86_400_000) return null;
  if (!["cash", "momo", "other", "owing"].includes(s.payment as string)) return null;
  if (!Array.isArray(s.lines) || s.lines.length < 1 || s.lines.length > 100) return null;
  const delivery = s.deliveryGHS === undefined ? 0 : pesewas(s.deliveryGHS);
  if (delivery === null) return null;

  const lines: CleanSale["lines"] = [];
  let total = delivery;
  for (const raw of s.lines as Record<string, unknown>[]) {
    const price = pesewas(raw?.unitPriceGHS);
    const q = raw?.quantity;
    if (price === null || typeof q !== "number" || !Number.isInteger(q) || q < 1 || q > 10_000) return null;
    if (typeof raw.itemKey !== "string" || typeof raw.name !== "string") return null;
    lines.push({ itemKey: raw.itemKey.slice(0, 80), name: raw.name.slice(0, 120), quantity: q, unitPricePesewas: price });
    total += price * q;
  }
  // The server works the total out itself and refuses a phone that disagrees.
  if (pesewas(s.totalGHS) !== total) return null;
  return { id: s.id, soldAt: new Date(s.soldAt), payment: s.payment as string, totalPesewas: total, lines, customerId: typeof s.customerId === "string" ? s.customerId.slice(0, 64) : null, replacesId: typeof s.replacesEntryId === "string" ? s.replacesEntryId.slice(0, 64) : null };
}

export function cleanVoid(body: unknown): { saleId: string; voidedAt: Date; reason: string } | null {
  if (!body || typeof body !== "object") return null;
  const v = body as Record<string, unknown>;
  if (typeof v.saleId !== "string" || !/^[\w-]{6,64}$/.test(v.saleId)) return null;
  if (typeof v.at !== "number" || !(v.at > 0) || v.at > Date.now() + 86_400_000) return null;
  const reason = typeof v.reason === "string" ? v.reason.trim().slice(0, 200) : "";
  return reason ? { saleId: v.saleId, voidedAt: new Date(v.at), reason } : null;
}

// The same checks as a cancellation, plus the correction's own id.
export function cleanCorrection(body: unknown) {
  const v = cleanVoid(body);
  const id = (body as { id?: unknown } | null)?.id;
  if (!v || typeof id !== "string" || !/^[\w-]{6,64}$/.test(id)) return null;
  return { id, saleId: v.saleId, correctedAt: v.voidedAt, reason: v.reason };
}

const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{6,64}$/.test(v);

export function cleanCustomer(body: unknown) {
  const c = (body ?? {}) as Record<string, unknown>;
  const name = typeof c.name === "string" ? c.name.trim().slice(0, 80) : "";
  const limit = c.creditLimitGHS === undefined ? null : pesewas(c.creditLimitGHS);
  if (!isId(c.id) || !name || (c.creditLimitGHS !== undefined && limit === null)) return null;
  return {
    id: c.id,
    name,
    phone: typeof c.phone === "string" ? c.phone.slice(0, 20) : null,
    limitPesewas: limit,
    payBy: typeof c.payBy === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.payBy) ? c.payBy : null,
  };
}

export function cleanPayment(body: unknown) {
  const p = (body ?? {}) as Record<string, unknown>;
  const amount = pesewas(p.amountGHS);
  if (!isId(p.id) || !isId(p.customerId) || !amount) return null;
  if (p.method !== "cash" && p.method !== "momo") return null;
  if (typeof p.at !== "number" || !(p.at > 0) || p.at > Date.now() + 86_400_000) return null;
  return {
    id: p.id,
    customerId: p.customerId,
    pesewas: amount,
    method: p.method,
    paidAt: new Date(p.at),
    voidedAt: typeof p.voidedAt === "number" && p.voidedAt > 0 ? new Date(p.voidedAt) : null,
  };
}

export function cleanProduct(body: unknown) {
  const p = (body ?? {}) as Record<string, unknown>;
  const name = typeof p.name === "string" ? p.name.trim().slice(0, 120) : "";
  const price = pesewas(p.priceGHS);
  const stock = p.stockCount === undefined ? 0 : p.stockCount;
  if (typeof p.id !== "string" || !/^[\w-]{1,64}$/.test(p.id) || !name || !price) return null;
  if (typeof stock !== "number" || !Number.isInteger(stock) || stock < 0 || stock > 1_000_000) return null;
  if (!["live", "out_of_stock", "draft", "paused"].includes(p.status as string)) return null;
  if (typeof p.category !== "string" || !p.category) return null;
  return { id: p.id, name, pricePesewas: price, stock, status: p.status as string, category: p.category.slice(0, 60), details: p };
}

// `items`, or one listingId and quantity. Never a price.
export function cleanBasket(body: unknown) {
  const o = (body ?? {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = text(o.name, 80);
  const address = text(o.address, 300);
  const raw = (Array.isArray(o.items) ? o.items : [o]) as Record<string, unknown>[];
  if (!isId(o.id) || !name || address.length < 5 || raw.length < 1 || raw.length > 20) return null;
  const items = new Map<string, { sellerId: string; productId: string; quantity: number }>();
  for (const line of raw) {
    const listing = /^srv-([0-9a-f-]{36})-([\w-]{1,64})$/.exec(text(line?.listingId, 120));
    const q = line?.quantity;
    if (!listing || typeof q !== "number" || !Number.isInteger(q) || q < 1 || q > 100 || items.has(listing[0])) return null;
    items.set(listing[0], { sellerId: listing[1], productId: listing[2], quantity: q });
  }
  const voucher = text(o.voucher, 16).toUpperCase();
  return { id: o.id, name, address, voucher, items: [...items.keys()].sort().map((k) => items.get(k)!) };
}
