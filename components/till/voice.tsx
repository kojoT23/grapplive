"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useShopOperator } from "@/lib/hooks/useShopOperator";
import { useSalesBookStore } from "@/lib/store/useSalesBookStore";
import { loadVoice, saveVoice } from "@/lib/utils/voiceStore";

const MAX_SECONDS = 30;
const button = "rounded-lg py-3 text-[13px] font-semibold";

export function PlayNote({ id }: { id: string }) {
  const [missing, setMissing] = useState(false);
  const play = async () => {
    const blob = await loadVoice(id).catch(() => undefined);
    if (!blob) return setMissing(true);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.play().catch(() => setMissing(true));
  };
  return (
    <button onClick={play} className="text-xs font-semibold text-gl-brand py-1">
      {missing ? "Can't play this note" : "Play voice note"}
    </button>
  );
}

// Paste the customer's message, or say it, then pick the goods with it on screen.
export function NewRequest() {
  const router = useRouter();
  const { sellerId } = useShopOperator();
  const requests = useSalesBookStore((s) => s.requests);
  const { addRequest, pickRequest, closeRequest } = useSalesBookStore.getState();
  const [text, setText] = useState("");
  const [pasting, setPasting] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);

  const record = async () => {
    if (recording) return recorder.current?.stop();
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      recorder.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      const timer = window.setTimeout(() => r.state === "recording" && r.stop(), MAX_SECONDS * 1000);
      r.onstop = async () => {
        window.clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const id = crypto.randomUUID();
        try {
          await saveVoice(id, new Blob(chunks, { type: r.mimeType }));
          addRequest({ id, hasAudio: true });
        } catch {
          setError("The voice note could not be saved on this phone.");
        }
      };
      r.start();
      setRecording(true);
    } catch {
      setError("Can't use the microphone. Allow it in your browser, or paste the message.");
    }
  };

  return (
    <div className="mb-3">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setPasting(!pasting)} className={`${button} border border-gl-brand text-gl-brand`}>Paste message</button>
        <button onClick={record} className={`${button} bg-gl-brand text-white`}>{recording ? "Stop recording" : "Record"}</button>
      </div>
      {pasting && (
        <div className="mt-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} aria-label="Customer's message" placeholder="Paste or type what they asked for" className="w-full border border-gl-border-strong rounded-lg px-3 py-2 text-[13px] text-gl-text outline-none" />
          <button
            onClick={() => {
              if (addRequest({ text }).ok) {
                setText("");
                setPasting(false);
              }
            }}
            className="w-full border border-gl-border-strong rounded-lg py-2 text-xs font-semibold text-gl-text"
          >
            Save message
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-gl-red mt-2">{error}</p>}
      {requests.filter((r) => r.sellerId === sellerId && !r.closed).map((r) => (
        <div key={r.id} className="bg-gl-amber-soft-bg rounded-lg px-3 py-2 mt-2 text-xs text-gl-text">
          {r.text && <p className="whitespace-pre-wrap">{r.text}</p>}
          {r.hasAudio && <PlayNote id={r.id} />}
          <div className="flex justify-between mt-1">
            <button
              onClick={() => {
                pickRequest(r.id);
                router.push("/sales/sell");
              }}
              className="font-semibold text-gl-brand py-1"
            >
              Add the goods
            </button>
            <button onClick={() => closeRequest(r.id)} className="font-semibold text-gl-text-secondary py-1">Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}
