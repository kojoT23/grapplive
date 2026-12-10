"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { IconMicrophone } from "@tabler/icons-react";
import {
  getSpeechRecognitionCtor,
  searchHrefFor,
  voiceErrorMessage,
  type SpeechRecognitionLike,
} from "@/lib/search/voice";

const subscribe = () => () => {};
const getSupported = () => getSpeechRecognitionCtor(window) !== null;

// The microphone in the Home search bar. Tap, say what you want, and the search page opens
// with the words filled in. Only shown where the browser can do speech recognition.
export function HomeVoiceSearchButton() {
  const router = useRouter();
  const supported = useSyncExternalStore(subscribe, getSupported, () => false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Stop listening if the page is left while the microphone is on.
  useEffect(() => () => recognitionRef.current?.stop(), []);

  if (!supported) return null;

  const handleClick = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getSpeechRecognitionCtor(window);
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-GH";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const href = searchHrefFor(event.results[0]?.[0]?.transcript ?? "");
      if (href) router.push(href);
    };
    recognition.onerror = (event) => setMessage(voiceErrorMessage(event.error));
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setMessage(null);
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={listening ? "Stop listening" : "Search by voice"}
        aria-pressed={listening}
        className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors ${
          listening ? "bg-gl-brand text-white animate-pulse" : "text-gl-text-secondary active:bg-gl-bg-muted"
        }`}
      >
        <IconMicrophone size={20} aria-hidden="true" />
      </button>
      <p
        role="status"
        className={
          message
            ? "absolute left-3 right-3 top-full mt-1 rounded-lg bg-white px-3 py-2 text-xs text-gl-text shadow-lg"
            : "sr-only"
        }
      >
        {listening ? "Listening…" : message}
      </p>
    </>
  );
}
