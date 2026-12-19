import type { InputHTMLAttributes } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  description?: string;
  playSound?: boolean;
};

export function ToggleSwitch({
  label,
  description,
  playSound = true,
  className = "",
  onChange,
  ...props
}: Props) {
  return (
    <label className={`cloud-switch ${className}`.trim()}>
      <input
        type="checkbox"
        onChange={(event) => {
          if (playSound) uiSounds.playPop();
          onChange?.(event);
        }}
        {...props}
      />
      <span className="cloud-switch-visual" aria-hidden="true" />
      {(label || description) && (
        <span>
          {label && <strong style={{ display: "block", fontSize: 12 }}>{label}</strong>}
          {description && (
            <small style={{ display: "block", fontSize: 10, color: "var(--cloud-muted)", marginTop: 2 }}>
              {description}
            </small>
          )}
        </span>
      )}
    </label>
  );
}
