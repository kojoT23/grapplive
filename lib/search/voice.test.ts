import { describe, expect, it } from "vitest";
import { getSpeechRecognitionCtor, searchHrefFor, voiceErrorMessage } from "./voice";

describe("getSpeechRecognitionCtor", () => {
  it("finds the standard one", () => {
    class Fake {}
    expect(getSpeechRecognitionCtor({ SpeechRecognition: Fake })).toBe(Fake);
  });

  it("finds the prefixed one used by Chrome", () => {
    class Fake {}
    expect(getSpeechRecognitionCtor({ webkitSpeechRecognition: Fake })).toBe(Fake);
  });

  it("returns null where the browser has none, or there is no window", () => {
    expect(getSpeechRecognitionCtor({})).toBeNull();
    expect(getSpeechRecognitionCtor(undefined)).toBeNull();
  });
});

describe("searchHrefFor", () => {
  it("builds the search link and escapes the words", () => {
    expect(searchHrefFor("kente dress")).toBe("/search?q=kente%20dress");
    expect(searchHrefFor("shoes & bags")).toBe("/search?q=shoes%20%26%20bags");
  });

  it("tidies spaces", () => {
    expect(searchHrefFor("  ankara   headwrap ")).toBe("/search?q=ankara%20headwrap");
  });

  it("goes nowhere when nothing was heard", () => {
    expect(searchHrefFor("   ")).toBeNull();
    expect(searchHrefFor("")).toBeNull();
  });
});

describe("voiceErrorMessage", () => {
  it("explains a blocked microphone", () => {
    expect(voiceErrorMessage("not-allowed")).toMatch(/blocked/i);
  });

  it("explains a missing connection", () => {
    expect(voiceErrorMessage("network")).toMatch(/internet/i);
  });

  it("says nothing when the person simply said nothing or tapped away", () => {
    expect(voiceErrorMessage("no-speech")).toBeNull();
    expect(voiceErrorMessage("aborted")).toBeNull();
  });

  it("has a plain fallback for anything else", () => {
    expect(voiceErrorMessage("audio-capture")).toMatch(/typing/i);
  });
});
