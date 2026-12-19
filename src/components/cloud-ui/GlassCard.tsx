"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { useElasticStretch } from "../../lib/useElasticStretch";

type Props = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  elevated?: boolean;
  /** Opt-in elastic stretch after long press (default false for performance). */
  stretchable?: boolean;
  /** Long-press hold duration in ms when stretchable is true (default 1200ms). */
  holdDelayMs?: number;
};

export function GlassCard({
  children,
  elevated = false,
  stretchable = false,
  holdDelayMs = 1200,
  className = "",
  ...props
}: Props) {
  const baseClass = elevated ? "glass-panel" : "glass-panel glass-card";
  const elastic = useElasticStretch<HTMLElement>({
    enabled: stretchable,
    holdDelayMs,
  });

  return (
    <section
      ref={elastic.ref}
      data-elastic-state={stretchable ? "idle" : undefined}
      className={`${baseClass} ${stretchable ? "cloud-elastic" : ""} ${className}`.trim()}
      {...elastic.handlers}
      {...props}
    >
      {children}
    </section>
  );
}
