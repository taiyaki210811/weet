"use client";

import { useState, type ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (nextOpen: boolean) => void;
  playSound?: boolean;
  className?: string;
};

export function Accordion({
  title,
  subtitle,
  children,
  defaultOpen = false,
  open,
  onToggle,
  playSound = true,
  className = "",
}: Props) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const expanded = isControlled ? open : internalOpen;

  const handleToggle = () => {
    const next = !expanded;
    if (playSound) uiSounds.playPop(next ? 35 : -35);
    if (!isControlled) setInternalOpen(next);
    onToggle?.(next);
  };

  return (
    <section className={`glass-panel cloud-accordion ${expanded ? "is-open" : ""} ${className}`.trim()}>
      <button
        type="button"
        className="cloud-accordion-trigger"
        aria-expanded={expanded}
        onClick={handleToggle}
      >
        <span className="cloud-accordion-heading">
          <strong>{title}</strong>
          {subtitle && <small>{subtitle}</small>}
        </span>
        <span className="cloud-accordion-chevron" aria-hidden="true">
          ▾
        </span>
      </button>
      {expanded && <div className="cloud-accordion-content">{children}</div>}
    </section>
  );
}
