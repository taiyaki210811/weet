"use client";

import { useEffect, type ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

export type ToastTone = "info" | "success" | "warning" | "error";

type Props = {
  open: boolean;
  message: ReactNode;
  tone?: ToastTone;
  title?: string;
  onClose?: () => void;
  durationMs?: number;
  playSound?: boolean;
  className?: string;
};

export function Toast({
  open,
  message,
  tone = "info",
  title,
  onClose,
  durationMs = 0,
  playSound = true,
  className = "",
}: Props) {
  useEffect(() => {
    if (!open || !playSound) return;
    if (tone === "success") uiSounds.playChime();
    else uiSounds.playPop();
  }, [open, tone, playSound]);

  useEffect(() => {
    if (!open || !onClose || durationMs <= 0) return;
    const timer = window.setTimeout(onClose, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, onClose, durationMs]);

  if (!open) return null;

  return (
    <div
      className={`glass-panel cloud-toast cloud-toast-${tone} ${className}`.trim()}
      role={tone === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <div className="cloud-toast-body">
        {title && <strong className="cloud-toast-title">{title}</strong>}
        <p className="cloud-toast-message">{message}</p>
      </div>
      {onClose && (
        <button
          type="button"
          className="cloud-toast-close"
          aria-label="通知を閉じる"
          onClick={() => {
            if (playSound) uiSounds.playSoftClose();
            onClose();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
