// Sample orders, customers and money exist for tests. The app shows them only if
// NEXT_PUBLIC_SAMPLES=1, so no real account sees things it did not create.
export const SHOW_SAMPLES = process.env.NODE_ENV === "test" || process.env.NEXT_PUBLIC_SAMPLES === "1";
