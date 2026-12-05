// Ghana phone numbers, as typed on the sign-in screen and as shown back on the code screen
// (ROADMAP.md §16 phase 7d). Pure functions, so the rules are tested.

// The nine digits after +233: "24 123 4567", "024 123 4567" and "0241234567" are all the
// same number. People in Ghana usually type the leading 0, and the old screen kept it, so
// it saved "+2330241234567", which is not a real number. Returns null unless exactly nine
// digits are left after the optional 0.
export function ghanaLocalDigits(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  const local = digits.startsWith("0") ? digits.slice(1) : digits;
  return /^\d{9}$/.test(local) ? local : null;
}

// "+233248562358" → "+233 24 856 2358". Anything that isn't a full +233 number is returned
// as it was, so a half-typed or old saved value is never garbled.
export function formatGhanaPhone(phone: string): string {
  const m = /^\+233(\d{2})(\d{3})(\d{4})$/.exec(phone);
  return m ? `+233 ${m[1]} ${m[2]} ${m[3]}` : phone;
}
