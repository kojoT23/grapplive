// Rounding for money (ROADMAP.md §16 phase 7-B18). Every amount in the app is in cedis with at most
// two decimals (pesewas). The usual `Math.round(n * 100) / 100` is wrong for exact halves because
// of floating-point error: 3% of GHS 5.50 is 0.165 exactly, but the computer holds 0.16499999999999998
// and rounds it DOWN to 0.16. Across commission amounts that was off by one pesewa about 1 time in 400.
//
// roundMoney rounds to the nearest pesewa, halves away from zero (0.165 -> 0.17, -0.165 -> -0.17),
// by first removing the floating-point noise. It is exact for any amount a person can type (two
// decimals) multiplied by a rate with up to four decimals (a basis point), up to GHS 1,000,000.
// The backend should do the same sum in whole pesewas (integers), never floating point.
export function roundMoney(n: number): number {
  if (!Number.isFinite(n)) return n;
  const sign = n < 0 ? -1 : 1;
  const pesewas = Number((Math.abs(n) * 100).toPrecision(12)); // 16.499999999999996 -> 16.5
  const rounded = Math.round(pesewas) / 100 || 0; // `|| 0` turns -0 into 0
  return sign * rounded || 0;
}

// How an amount is shown: whole cedis as 1,234 and anything with pesewas as 1,234.50 (always
// two decimals, never 1,234.5). Callers add the "GHS " themselves.
export function formatMoney(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const v = roundMoney(n);
  return Number.isInteger(v)
    ? v.toLocaleString("en-GH")
    : v.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
