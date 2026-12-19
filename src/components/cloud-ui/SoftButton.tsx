import type { ButtonHTMLAttributes, ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "default" | "primary" | "text";
  playSound?: boolean;
};

export function SoftButton({
  children,
  variant = "default",
  playSound = true,
  className = "",
  onClick,
  ...props
}: Props) {
  const variantClass =
    variant === "primary"
      ? "soft-button primary-button"
      : variant === "text"
        ? "text-button"
        : "soft-button";

  return (
    <button
      className={`${variantClass} ${className}`.trim()}
      onClick={(event) => {
        if (playSound) uiSounds.playPop();
        onClick?.(event);
      }}
      {...props}
    >
      {variant === "text" ? children : <span className="cloud-btn-inner">{children}</span>}
    </button>
  );
}
