const FIELDS = ["Carrier", "Courier name and plate", "Tracking reference", "Delivery window", "Proof of delivery"];

export function Partners() {
  return (
    <div className="mx-3 md:mx-5 flex flex-col gap-3 max-w-[760px] text-gl-text">
      <div className="bg-white border border-gl-border rounded-xl px-4 py-8 text-center">
        <h2 className="text-[16px] font-semibold">No courier partners yet</h2>
        <p className="text-[13px] text-gl-text-secondary mt-1">
          Partners will appear here once courier companies can be added.
        </p>
      </div>
      <div className="bg-[#FAF8F4] border border-gl-border rounded-xl px-4 py-3">
        <h3 className="text-[13px] font-semibold">What each partner delivery will show</h3>
        <ul className="list-disc pl-5 mt-1 text-[13px] text-gl-text-secondary">
          {FIELDS.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
