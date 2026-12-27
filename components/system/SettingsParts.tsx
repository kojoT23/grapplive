export const row = "block w-full text-left border-b border-gl-border py-3 text-[13px] text-gl-text";

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="text-xs font-semibold text-gl-text-secondary mb-1">{title}</h2>
      {children}
    </section>
  );
}
