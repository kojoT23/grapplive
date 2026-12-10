// Turns the grid of dark and light squares a QR library returns into one SVG path (phase 7p).
// `quiet` is the blank border a scanner needs around the code (4 squares is the standard).
export const QR_QUIET_ZONE = 4;

export function qrPath(data: boolean[][], quiet: number = QR_QUIET_ZONE): string {
  let path = "";
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }),
  );
  return path;
}

export const qrViewSize = (data: boolean[][], quiet: number = QR_QUIET_ZONE): number => data.length + quiet * 2;
