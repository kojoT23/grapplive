import type { SalesError } from "@/lib/store/useSalesBookStore";

export const salesErrorText: Record<SalesError, string> = {
  owner_only: "Only the owner can void a credit sale.",
  bad_ref: "Check the reference from the MoMo SMS.",
  ref_used: "That reference is already on another payment.",
  bad_file: "That isn't a GRAPPlive backup file.",
  not_empty: "This phone already has shop records. Restore is only for a new or cleared phone.",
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
  credit_off: "This shop isn't selling on credit.",
  not_approved: "The owner hasn't approved this customer for credit.",
  over_limit: "That is more than this customer's credit limit allows.",
  name_taken: "You already have one with that name.",
};
