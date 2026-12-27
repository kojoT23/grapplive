// NOT real security. This string ships in the client-side JS, so anyone who reads the bundle (or
// this public repo) can find it. It only stops someone stumbling onto the staff sign-in. The real
// fix is server-side staff accounts with a second step, which needs the backend (ROADMAP.md §17).
// Nothing real may sit behind this until then: staff screens only show the data in this browser.
export const STAFF_PASSPHRASE = "grapplive-staff-2026";

export function passphraseOk(input: string): boolean {
  return input.trim() === STAFF_PASSPHRASE;
}
