// The picture in a link preview: the brand colour, what is being shared and who from.
// Drawn by Next's built-in ImageResponse (next/og), so no package is needed. It can
// only use inline styles.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

export function OgCard({ kicker, title, line }: { kicker: string; title: string; line: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#D23F1B",
        color: "#FFFFFF",
        padding: 72,
      }}
    >
      <div style={{ display: "flex", fontSize: 40, fontWeight: 700, letterSpacing: 2 }}>GRAPPlive</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 36, opacity: 0.9, marginBottom: 16 }}>{kicker}</div>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>{title}</div>
      </div>
      <div style={{ display: "flex", fontSize: 36, opacity: 0.95 }}>{line}</div>
    </div>
  );
}
