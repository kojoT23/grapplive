import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

// Guards for the rules in AGENTS.md that were broken more than once (ROADMAP.md §16 phase 7-B17).
// If one of these fails, a screen has gone against a rule written down for a reason.

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (path.endsWith(".tsx")) out.push(path);
  }
  return out;
}

const screens = [...files("app"), ...files("components")];
const read = (f: string) => readFileSync(f, "utf8");
const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length;

describe("repo rules", () => {
  it("uses Next <Link>, never a raw <a> (WhatsApp, tel: and maps links included)", () => {
    const bad = screens.flatMap((f) => [...read(f).matchAll(/<a[\s>]/g)].map((m) => `${f}:${lineOf(read(f), m.index ?? 0)}`));
    expect(bad).toEqual([]);
  });

  it("has no text below 12px (text-xs)", () => {
    const bad = screens.flatMap((f) =>
      [...read(f).matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].filter((m) => Number(m[1]) < 12).map((m) => `${f}:${lineOf(read(f), m.index ?? 0)} ${m[0]}`)
    );
    expect(bad).toEqual([]);
  });

  it("never injects raw HTML", () => {
    const bad = screens.filter((f) => /dangerouslySetInnerHTML|\.innerHTML\s*=/.test(read(f)));
    expect(bad).toEqual([]);
  });

  it("opens new windows with noopener", () => {
    const bad = screens.flatMap((f) => [...read(f).matchAll(/window\.open\([^;]*;/g)].filter((m) => !m[0].includes("noopener")).map((m) => `${f}: ${m[0]}`));
    expect(bad).toEqual([]);
  });

  it("opens external links in a new tab only with rel=noopener", () => {
    const bad = screens.flatMap((f) =>
      [...read(f).matchAll(/<Link\b[^>]*target="_blank"[^>]*>/g)].filter((m) => !/noopener|noreferrer/.test(m[0])).map((m) => `${f}:${lineOf(read(f), m.index ?? 0)}`)
    );
    expect(bad).toEqual([]);
  });

  it("rounds money only through roundMoney, shows it only through formatMoney", () => {
    const ts = (dir: string, out: string[] = []): string[] => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) ts(path, out);
        else if (/\.tsx?$/.test(path) && !/\.test\./.test(path)) out.push(path);
      }
      return out;
    };
    // Rating averages are not money; the helper itself is allowed to do the sum.
    const notMoney = ["lib/money.ts", "lib/store/useRiderIdentityStore.ts"];
    const handRolled = [...ts("lib"), ...ts("app"), ...ts("components")]
      .filter((f) => !notMoney.includes(f.replace(/\\/g, "/")))
      .filter((f) => /Math\.round\([^;\n]*\*\s*100\)\s*\/\s*100/.test(read(f)));
    expect(handRolled).toEqual([]);
    expect(screens.filter((f) => read(f).includes('toLocaleString("en-GH")'))).toEqual([]);
  });

  it("keeps the manifest in the brand colour", () => {
    expect(JSON.parse(readFileSync("public/manifest.json", "utf8")).theme_color).toBe("#D23F1B");
  });
});
