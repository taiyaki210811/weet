import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "pink" | "mint" | "lilac" | "sky" | "butter" | "plain";

type Props = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
};

export function Badge({
  children,
  tone = "plain",
  dot = false,
  className = "",
  ...props
}: Props) {
  return (
    <span className={`cloud-badge cloud-badge-${tone} ${className}`.trim()} {...props}>
      {dot && <span className="cloud-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
