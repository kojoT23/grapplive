"use client";

import { useState } from "react";
import { IconCamera } from "@tabler/icons-react";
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
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- a local data URL, never sent anywhere
        <img src={value} alt={`${label}, as you will send it`} className="w-full max-h-48 object-contain rounded-xl border border-gl-border mb-1.5 bg-gl-bg-muted" />
      )}
      <label
        htmlFor={id}
        className="flex items-center gap-3 rounded-xl border border-dashed border-gl-brand bg-gl-brand-soft-bg px-3 py-3 cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gl-brand"
      >
        <IconCamera size={22} className="text-gl-brand shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-gl-brand-soft-text">{value ? `Retake: ${label}` : `Tap to add: ${label}`}</span>
          <span className="block text-xs text-gl-text-secondary">{hint}</span>
        </span>
        <input
          id={id}
          type="file"
          accept="image/*"
          capture={capture}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>
      {busy && <p className="text-xs text-gl-text-secondary mt-1">Preparing the photo…</p>}
      {error && (
        <p className="text-xs text-gl-red mt-1" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
