import type { HTMLAttributes, ReactNode } from "react";

type Props = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  elevated?: boolean;
};

export function GlassCard({ children, elevated = false, className = "", ...props }: Props) {
  const baseClass = elevated ? "glass-panel" : "glass-panel glass-card";

  return (
    <section className={`${baseClass} ${className}`.trim()} {...props}>
      {children}
    </section>
  );
}
