"use client";

import type { InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  showValue?: boolean;
  valueSuffix?: string;
  className?: string;
};

export function Slider({
  label,
  showValue = true,
  valueSuffix = "",
  value,
  defaultValue,
  className = "",
  ...props
}: Props) {
  const displayValue = value ?? defaultValue ?? 0;

  return (
    <div className={`cloud-slider-wrap ${className}`.trim()}>
      {(label || showValue) && (
        <div className="cloud-slider-meta">
          {label && <span>{label}</span>}
          {showValue && (
            <strong>
              {displayValue}
              {valueSuffix}
            </strong>
          )}
        </div>
      )}
      <input
        type="range"
        className="cloud-slider"
        value={value}
        defaultValue={defaultValue}
        {...props}
      />
    </div>
  );
}
