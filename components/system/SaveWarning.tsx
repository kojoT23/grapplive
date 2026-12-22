"use client";

import { useSyncExternalStore } from "react";
import { hasUnsavedChanges, subscribeSaveStatus } from "@/lib/utils/save-status";

// Shown when a change could not be saved on this device (phase 7-B22).
export function SaveWarning() {
  const unsaved = useSyncExternalStore(subscribeSaveStatus, hasUnsavedChanges, () => false);
  if (!unsaved) return null;
  return (
    <div role="alert" className="fixed top-0 inset-x-0 z-[100] mx-auto max-w-[480px] md:max-w-[720px] bg-gl-red text-white text-xs font-semibold px-4 py-2.5">
      Your latest changes are not saved on this device. Storage may be full or blocked. They will be lost if you close or reload the app.
    </div>
  );
}
