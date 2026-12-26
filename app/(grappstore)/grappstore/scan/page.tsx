"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconArrowLeft } from "@tabler/icons-react";
import { appPath } from "@/lib/utils/scanLink";

// The browser's own code reader. Android Chrome has it; iPhone Safari doesn't.
type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;

const NO_SCANNER = "This browser can't scan codes. Open your phone's camera app and point it at the code.";

export default function ScanPage() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Point the camera at a shop's QR code.");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const start = async () => {
      const Reader = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
      if (!Reader || !navigator.mediaDevices?.getUserMedia) return setMessage(NO_SCANNER);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        const reader = new Reader({ formats: ["qr_code"] });
        const look = async () => {
          if (stopped || !video.current) return;
          const [found] = await reader.detect(video.current).catch(() => []);
          if (stopped) return;
          const path = found && appPath(found.rawValue, window.location.origin);
          if (path) return router.push(path);
          if (found) setMessage("That code isn't a GRAPPlive shop or product.");
          timer = setTimeout(look, 300);
        };
        look();
      } catch {
        setMessage("The camera isn't available. Allow camera access, then open this screen again.");
      }
    };
    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [router]);

  return (
    <div className="min-h-dvh bg-black px-4 pt-4">
      <div className="flex items-center gap-2 mb-4">
        <Link href="/home" aria-label="Back" className="p-1">
          <IconArrowLeft size={18} className="text-white" />
        </Link>
        <h1 className="text-[14px] font-semibold text-white">Scan a code</h1>
      </div>
      <video ref={video} muted playsInline aria-label="Camera" className="w-full max-w-sm mx-auto aspect-square object-cover rounded-lg bg-white/10" />
      <p role="status" className="text-center text-[13px] text-white mt-4">{message}</p>
    </div>
  );
}
