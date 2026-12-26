"use client";

import { useEffect, useState } from "react";
import { deletePhoto, loadPhoto, savePhoto, shrinkPhoto } from "@/lib/utils/photoStore";

// One optional photo for a shop item, used on the offer banner (7-B37).
export function ItemPhoto({ itemId, name }: { itemId: string; name: string }) {
  const [photo, setPhoto] = useState<string>();
  const [error, setError] = useState("");

  useEffect(() => {
    loadPhoto(itemId).then(setPhoto).catch(() => {});
  }, [itemId]);

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const small = await shrinkPhoto(file);
      await savePhoto(itemId, small);
      setPhoto(small);
      setError("");
    } catch {
      setError("Couldn't save that photo. Try another.");
    }
  };

  return (
    <div className="flex items-center gap-3 py-1">
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo kept on this phone */}
      {photo && <img src={photo} alt={name} className="w-12 h-12 rounded-lg object-cover" />}
      <label className="text-xs font-semibold text-gl-text-secondary py-1 cursor-pointer">
        {photo ? "Change photo" : "Add photo"}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {photo && (
        <button onClick={() => deletePhoto(itemId).then(() => setPhoto(undefined)).catch(() => {})} className="text-xs font-semibold text-gl-text-secondary py-1">
          Remove photo
        </button>
      )}
      {error && <p role="alert" className="text-xs text-gl-red">{error}</p>}
    </div>
  );
}
