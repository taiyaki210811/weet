"use client";

import { useEffect, useRef, type PointerEventHandler } from "react";

export type ElasticStretchOptions = {
  /** Opt-in switch. Keep false (default) for heavy lists/large views. */
  enabled?: boolean;
  /** Long-press duration before stretching unlocks (default 1200ms). */
  holdDelayMs?: number;
  /** Drag distance before 2s completes that cancels the hold (preserves normal scrolling). */
  moveCancelPx?: number;
  /** Maximum pull distance in pixels (default 28). */
  maxPull?: number;
  /** Maximum stretch scale delta (default 0.085 => up to 1.085x). */
  maxScale?: number;
  /** Resistance factor on drag delta (default 0.24). */
  resistance?: number;
  /** Optional callback fired the moment stretching unlocks after the hold delay. */
  onArmed?: () => void;
};

/**
 * Lightweight long-press (default 1.2s) elastic stretch hook.
 * Uses direct DOM transform + requestAnimationFrame (zero React re-renders while dragging).
 * When `enabled` is false, attaches zero timers or listeners.
 */
export function useElasticStretch<T extends HTMLElement = HTMLElement>({
  enabled = false,
  holdDelayMs = 1200,
  moveCancelPx = 10,
  maxPull = 28,
  maxScale = 0.085,
  resistance = 0.24,
  onArmed,
}: ElasticStretchOptions = {}) {
  const ref = useRef<T | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const armedRef = useRef(false);
  const pendingTransformRef = useRef<string | null>(null);

  const clearHoldTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (!enabled) {
    return {
      ref,
      isElastic: false,
      handlers: {},
    };
  }

  const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

  const setStateAttr = (el: HTMLElement | null, state: "idle" | "holding" | "armed") => {
    if (!el) return;
    el.dataset.elasticState = state;
  };

  const flushTransform = () => {
    rafRef.current = null;
    const el = ref.current;
    const next = pendingTransformRef.current;
    if (el && next !== null) {
      el.style.transform = next;
    }
  };

  const onPointerDown: PointerEventHandler<T> = (event) => {
    if (event.button !== 0) return;
    const el = event.currentTarget;
    ref.current = el;
    startRef.current = { x: event.clientX, y: event.clientY };
    armedRef.current = false;
    setStateAttr(el, "holding");

    clearHoldTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!startRef.current || !ref.current) return;
      armedRef.current = true;
      setStateAttr(ref.current, "armed");
      ref.current.style.transition = "transform 160ms cubic-bezier(0.22, 1.4, 0.36, 1)";
      ref.current.style.transform = "translate3d(0px, 0px, 0) scale(1.028, 1.028)";
      ref.current.setPointerCapture?.(event.pointerId);
      navigator.vibrate?.(12);
      onArmed?.();
    }, holdDelayMs);
  };

  const onPointerMove: PointerEventHandler<T> = (event) => {
    const start = startRef.current;
    if (!start) return;

    const dxRaw = event.clientX - start.x;
    const dyRaw = event.clientY - start.y;

    // Cancel hold if user starts scrolling/moving before the 2s delay finishes
    if (!armedRef.current) {
      if (Math.hypot(dxRaw, dyRaw) > moveCancelPx) {
        clearHoldTimer();
        startRef.current = null;
        setStateAttr(ref.current, "idle");
      }
      return;
    }

    const tx = clamp(dxRaw * resistance, maxPull);
    const ty = clamp(dyRaw * resistance, maxPull);
    const stretchX = 1 + (Math.abs(tx) / maxPull) * maxScale - (Math.abs(ty) / maxPull) * (maxScale * 0.45);
    const stretchY = 1 + (Math.abs(ty) / maxPull) * maxScale - (Math.abs(tx) / maxPull) * (maxScale * 0.45);

    const el = ref.current;
    if (el) el.style.transition = "none";

    pendingTransformRef.current = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`;
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(flushTransform);
    }
  };

  const release: PointerEventHandler<T> = () => {
    clearHoldTimer();
    const el = ref.current;
    const wasArmed = armedRef.current;
    startRef.current = null;
    armedRef.current = false;
    pendingTransformRef.current = null;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setStateAttr(el, "idle");
    if (el && wasArmed) {
      el.style.transition = "transform 440ms cubic-bezier(0.22, 1.4, 0.36, 1)";
      el.style.transform = "translate3d(0px, 0px, 0) scale(1, 1)";
    }
  };

  return {
    ref,
    isElastic: true,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: release,
      onPointerCancel: release,
      onPointerLeave: release,
    },
  };
}
