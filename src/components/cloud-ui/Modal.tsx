"use client";

import type { ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
};

export function Modal({ open, onClose, children, className = "", ariaLabel }: Props) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          uiSounds.playSoftClose();
          onClose();
        }
      }}
    >
      <section className={`glass-panel modal-card ${className}`.trim()}>
        <button
          type="button"
          className="modal-close"
          aria-label="閉じる"
          onClick={() => {
            uiSounds.playSoftClose();
            onClose();
          }}
        >
          ×
        </button>
        {children}
      </section>
    </div>
  );
}
