const ROLES = [
  ["Support agent", "Orders, chat and small disputes"],
  ["Support lead", "Assigning work, time limits and overrides with a reason"],
  ["Operations", "Deliveries, riders and cash"],
  ["KYC reviewer", "Seller and rider ID checks"],
  ["Finance", "Cash, revenue, pricing and refunds"],
  ["Catalog reviewer", "Product checks and restricted items"],
  ["Dispatcher", "Matching jobs to riders, reassigning and courier partners"],
  ["Rider coordinator", "Signing up riders, rider questions and cash follow-up"],
  ["Seller success", "Helping new shops set up and sell"],
  ["Fraud and safety", "Suspicious accounts, repeat disputes and suspensions"],
  ["Admin", "Staff accounts and settings"],
];

export function Staff() {
  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-2 max-w-[760px] text-gl-text">
      <p className="text-[13px] bg-gl-amber-soft-bg text-gl-amber-soft-text rounded-xl px-4 py-3">
        Staff accounts aren&apos;t available yet. Everyone who signs in with the passphrase can do everything. These are the planned roles.
      </p>
      {ROLES.map(([name, can]) => (
        <div key={name} className="bg-white border border-gl-border rounded-xl px-4 py-3">
          <div className="text-[14px] font-semibold">{name}</div>
          <div className="text-xs text-gl-text-secondary">{can}</div>
        </div>
      ))}
    </div>
  );
}
