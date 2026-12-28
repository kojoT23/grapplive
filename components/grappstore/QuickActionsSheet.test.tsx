import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QuickActionsSheet } from "./QuickActionsSheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

const render = (isOpen: boolean) => renderToStaticMarkup(<QuickActionsSheet isOpen={isOpen} onClose={() => {}} />);

describe("the quick actions sheet", () => {
  it("is hidden when closed in a way that doesn't depend on the CSS translate property, so older Android browsers can't leave it on top of the bottom bar", () => {
    const html = render(false);
    expect(html).toContain("invisible");
    expect(html).toContain("pointer-events-none");
    expect(html).not.toContain(" visible");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('inert=""'); // its buttons can't be reached while it is closed
  });

  it("is shown, dimmed and reachable when open", () => {
    const html = render(true);
    expect(html).toContain("visible");
    expect(html).not.toContain("invisible");
    expect(html).toContain("bg-black/45");
    expect(html).toContain("pointer-events-auto");
    expect(html).toContain('aria-hidden="false"');
    expect(html).not.toContain("inert");
  });

  it("still offers the three real actions, without the photo search that is not real yet", () => {
    const html = render(true);
    for (const label of ["Scan &amp; shop", "Track order", "Request item"]) expect(html).toContain(label);
    expect(html).not.toContain("Photo search");
  });
});
