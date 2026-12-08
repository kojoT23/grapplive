import { describe, it, expect } from "vitest";
import { parsePostLink } from "./links";

describe("parsePostLink", () => {
  it("accepts links on the three platforms and names the platform", () => {
    expect(parsePostLink("https://www.tiktok.com/@ama/video/123")).toMatchObject({ ok: true, platform: "tiktok" });
    expect(parsePostLink("https://vm.tiktok.com/ZMabc/")).toMatchObject({ ok: true, platform: "tiktok" });
    expect(parsePostLink("https://www.instagram.com/reel/abc/")).toMatchObject({ ok: true, platform: "instagram" });
    expect(parsePostLink("https://instagr.am/p/abc")).toMatchObject({ ok: true, platform: "instagram" });
    expect(parsePostLink("https://www.facebook.com/ama/videos/1")).toMatchObject({ ok: true, platform: "facebook" });
    expect(parsePostLink("https://fb.watch/abc/")).toMatchObject({ ok: true, platform: "facebook" });
  });
  it("adds https when it is missing and upgrades http", () => {
    expect(parsePostLink("tiktok.com/@ama/video/1")).toMatchObject({ ok: true, url: "https://tiktok.com/@ama/video/1" });
    expect(parsePostLink("http://www.instagram.com/p/1/")).toMatchObject({ ok: true, url: "https://www.instagram.com/p/1/" });
  });
  it("trims spaces around the link", () => {
    expect(parsePostLink("  https://www.tiktok.com/@ama  ")).toMatchObject({ ok: true });
  });
  it("rejects an empty link", () => {
    expect(parsePostLink("")).toMatchObject({ ok: false });
    expect(parsePostLink("   ")).toMatchObject({ ok: false });
  });
  it("rejects other sites, including look-alike domains", () => {
    expect(parsePostLink("https://youtube.com/watch?v=1")).toMatchObject({ ok: false });
    expect(parsePostLink("https://tiktok.com.evil.net/@ama")).toMatchObject({ ok: false });
    expect(parsePostLink("https://nottiktok.com/@ama")).toMatchObject({ ok: false });
    expect(parsePostLink("https://evil.net/?u=tiktok.com")).toMatchObject({ ok: false });
  });
  it("rejects anything that is not a web link", () => {
    expect(parsePostLink("javascript:alert(1)")).toMatchObject({ ok: false });
    expect(parsePostLink("data:text/html,hello")).toMatchObject({ ok: false });
    expect(parsePostLink("mailto:a@tiktok.com")).toMatchObject({ ok: false });
    expect(parsePostLink("not a link at all")).toMatchObject({ ok: false });
  });
  it("rejects links with a username or password in them", () => {
    expect(parsePostLink("https://user:pw@tiktok.com/@ama")).toMatchObject({ ok: false });
  });
});
