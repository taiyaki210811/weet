"use client";

import type { ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

export type ChipOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  disabled?: boolean;
};

type SingleProps<T extends string> = {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  multiple?: false;
  tone?: "pink" | "mint" | "lilac";
  playSound?: boolean;
  className?: string;
};

type MultiProps<T extends string> = {
  options: ChipOption<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  multiple: true;
  tone?: "pink" | "mint" | "lilac";
  playSound?: boolean;
  className?: string;
};

export function ChipGroup<T extends string>(props: SingleProps<T> | MultiProps<T>) {
  const { options, tone = "lilac", playSound = true, className = "" } = props;

  const isSelected = (optionValue: T) =>
    props.multiple ? props.value.includes(optionValue) : props.value === optionValue;

  const handleSelect = (optionValue: T) => {
    if (playSound) uiSounds.playPop();

    if (props.multiple) {
      const next = props.value.includes(optionValue)
        ? props.value.filter((item) => item !== optionValue)
        : [...props.value, optionValue];
      props.onChange(next);
      return;
    }

    props.onChange(optionValue);
  };

  return (
    <div
      className={`cloud-chip-group ${className}`.trim()}
      role={props.multiple ? "group" : "radiogroup"}
    >
      {options.map((option) => {
        const selected = isSelected(option.value);
        return (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            aria-pressed={props.multiple ? selected : undefined}
            aria-checked={props.multiple ? undefined : selected}
            role={props.multiple ? undefined : "radio"}
            className={`cloud-chip ${selected ? `is-selected cloud-chip-${tone}` : ""}`.trim()}
            onClick={() => handleSelect(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
