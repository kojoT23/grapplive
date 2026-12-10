// Voice search for the Home search bar. It uses the phone browser's own speech recognition
// (Chrome on Android has it; it needs a connection, and some browsers have none), so nothing
// is installed and no audio goes anywhere GRAPPlive controls. Where the browser has none, the
// microphone is not shown.

// The small part of the browser's speech recognition that this uses.
export type SpeechRecognitionResultLike = { 0: { transcript: string }; length: number };
export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(win: unknown): SpeechRecognitionCtor | null {
  if (!win || typeof win !== "object") return null;
  const w = win as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Where a spoken phrase goes: the search page with the words filled in. Nothing heard, nowhere.
export function searchHrefFor(transcript: string): string | null {
  const words = transcript.trim().replace(/\s+/g, " ");
  return words ? `/search?q=${encodeURIComponent(words)}` : null;
}

// What to tell the person when listening failed. "no-speech" and "aborted" are normal (they
// said nothing, or tapped away), so they get no message.
export function voiceErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone is blocked. Allow it for this site in your browser settings.";
    case "network":
      return "Voice search needs an internet connection.";
    case "no-speech":
    case "aborted":
      return null;
    default:
      return "Voice search didn't work. Try typing instead.";
  }
}
