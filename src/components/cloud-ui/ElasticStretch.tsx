"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { useElasticStretch, type ElasticStretchOptions } from "../../lib/useElasticStretch";

type Props = HTMLAttributes<HTMLDivElement> &
  ElasticStretchOptions & {
    children: ReactNode;
  };

/**
 * Optional wrapper that unlocks elastic stretch after a long press (default 1.2s).
 * Defaults to `enabled={false}` to avoid overhead on large lists or full pages.
 */
export function ElasticStretch({
  children,
  enabled = false,
  holdDelayMs = 1200,
  moveCancelPx,
  maxPull,
  maxScale,
  resistance,
  onArmed,
  className = "",
  ...props
}: Props) {
  const elastic = useElasticStretch<HTMLDivElement>({
    enabled,
    holdDelayMs,
    moveCancelPx,
    maxPull,
    maxScale,
    resistance,
    onArmed,
  });

  return (
    <div
      ref={elastic.ref}
      data-elastic-state={enabled ? "idle" : undefined}
      className={`${enabled ? "cloud-elastic" : ""} ${className}`.trim()}
      {...elastic.handlers}
      {...props}
    >
      {children}
    </div>
  );
}
