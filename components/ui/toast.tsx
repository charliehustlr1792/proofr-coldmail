"use client";

import { useEffect } from "react";

type ToastProps = {
  message: string;
  open: boolean;
  onClose: () => void;
};

export function Toast({ message, open, onClose }: ToastProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const timeout = window.setTimeout(onClose, 4000);
    return () => window.clearTimeout(timeout);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed bottom-5 right-5 z-50 max-w-sm border-[3px] border-black bg-[#6BCB77] p-4 font-bold shadow-[5px_5px_0_#171717]"
      role="status"
    >
      <div className="flex items-start justify-between gap-4">
        <p>{message}</p>
        <button aria-label="Dismiss notification" onClick={onClose} type="button">
          ×
        </button>
      </div>
    </div>
  );
}
