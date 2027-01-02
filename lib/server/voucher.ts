export function cleanVoucher(body: unknown) {
  const v = (body ?? {}) as Record<string, unknown>;
  const code = typeof v.code === "string" ? v.code.trim().toUpperCase() : "";
  const pesewas = (n: unknown) => (typeof n === "number" && n > 0 && n <= 100_000 ? Math.round(n * 100) : null);
  const off = pesewas(v.offGHS);
  const min = pesewas(v.minGHS);
  const uses = v.maxUses;
  if (!/^[A-Z0-9]{4,16}$/.test(code) || !off || !min || min <= off) return null;
  if (typeof uses !== "number" || !Number.isInteger(uses) || uses < 1 || uses > 1000) return null;
  return { code, off, min, uses };
}

// Takes the discount off one seller's lines, never below zero on any line.
export function spreadDiscount(lines: number[], off: number): number[] {
  let left = off;
  return lines.map((line) => {
    const take = Math.min(line, left);
    left -= take;
    return take;
  });
}
