"use client";

import { useState } from "react";
import { compressImageFile, MAX_IMAGE_BYTES } from "@/lib/utils/image-upload";
import { MAX_PHOTO_CHARS } from "@/lib/mock-data/riderId";

// Takes or chooses one photo and shrinks it (an ID photo has to stay readable, so it is
// kept larger than a product photo, but well under the browser's storage limits).
export function IdPhotoPicker({
  id,
  label,
  hint,
  capture,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  capture: "environment" | "user"; // which camera a phone opens
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) return setError("Choose a photo (a picture file).");
    if (file.size > MAX_IMAGE_BYTES) return setError("That photo is too large. Take it again.");
    setBusy(true);
    try {
      const dataUrl = await compressImageFile(file, { maxDimension: 1100, quality: 0.7 });
      if (dataUrl.length > MAX_PHOTO_CHARS) setError("That photo is still too big. Take it again with the camera a little further away.");
      else onChange(dataUrl);
    } catch {
      setError("We couldn't read that photo. Try another.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-xs font-semibold text-gl-text mb-0.5">
        {label}
      </label>
      <p className="text-xs text-gl-text-secondary mb-1.5">{hint}</p>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- a local data URL, never sent anywhere
        <img src={value} alt={`${label}, as you will send it`} className="w-full max-h-48 object-contain rounded-lg border border-gl-border mb-1.5 bg-gl-bg-muted" />
      )}
      <input
        id={id}
        type="file"
        accept="image/*"
        capture={capture}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
        className="block w-full text-xs text-gl-text file:mr-3 file:rounded-lg file:border file:border-gl-border-strong file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-gl-text"
      />
      {busy && <p className="text-xs text-gl-text-secondary mt-1">Preparing the photo…</p>}
      {error && (
        <p className="text-xs text-gl-red mt-1" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
