import type { ButtonHTMLAttributes, ReactNode } from "react";
import { uiSounds } from "../../lib/uiSounds";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  tone?: "pink" | "mint" | "lilac" | "plain";
  playSound?: boolean;
};

export function PillButton({
  children,
  tone = "plain",
  playSound = true,
  className = "",
  onClick,
  ...props
}: Props) {
  return (
    <button
      className={`pill-button pill-${tone} ${className}`.trim()}
      onClick={(event) => {
        if (playSound) uiSounds.playPop();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
