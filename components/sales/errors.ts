import type { SalesError } from "@/lib/store/useSalesBookStore";

export const salesErrorText: Record<SalesError, string> = {
  forbidden: "You can't do that on this account.",
  invalid: "Check the numbers and try again.",
  empty: "Add at least one item first.",
  no_open_day: "Start today's sales first.",
  day_already_open: "Today's sales are already started.",
  day_closed: "That day is closed. Ask the owner to correct it.",
  not_found: "That item can't be found any more.",
  reason_required: "Give a short reason (at least 3 letters).",
  note_required: "The cash doesn't match. Add a short note saying why.",
  not_correctable: "That entry can't be corrected.",
  name_taken: "You already have one with that name.",
};
