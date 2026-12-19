"use client";

import type { ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

export type TabOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
};

type Props<T extends string> = {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  playSound?: boolean;
  className?: string;
  ariaLabel?: string;
};

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
  playSound = true,
  className = "",
  ariaLabel,
}: Props<T>) {
  return (
    <div
      className={`cloud-tabs ${fullWidth ? "is-full" : ""} ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            disabled={option.disabled}
            aria-selected={active}
            className={`cloud-tab ${active ? "is-active" : ""}`.trim()}
            onClick={() => {
              if (!active) {
                if (playSound) uiSounds.playPop(40);
                onChange(option.value);
              }
            }}
          >
            <span>{option.label}</span>
            {option.badge !== undefined && <span className="cloud-tab-badge">{option.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
