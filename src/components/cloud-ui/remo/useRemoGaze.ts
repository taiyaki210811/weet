"use client";

import { useEffect, useState, type RefObject } from "react";
import { REMO_GAZE_LIMITS } from "./remoConfig";

type GazeOptions = {
  svgRef: RefObject<SVGSVGElement | null>;
  trackCursor: boolean;
  lookX?: number;
  lookY?: number;
  defaultLook?: { x: number; y: number };
  autoBlink?: boolean;
};

export function useRemoGaze({
  svgRef,
  trackCursor,
  lookX,
  lookY,
  defaultLook,
  autoBlink = true,
}: GazeOptions) {
  const restX = defaultLook ? defaultLook.x * REMO_GAZE_LIMITS.maxX : REMO_GAZE_LIMITS.restX;
  const restY = defaultLook ? defaultLook.y * REMO_GAZE_LIMITS.maxY : REMO_GAZE_LIMITS.restY;

  const [gaze, setGaze] = useState({ x: restX, y: restY });
  const [isBlinking, setIsBlinking] = useState(false);

  const isControlled = lookX !== undefined || lookY !== undefined;

  useEffect(() => {
    if (!trackCursor || isControlled) {
      setGaze({ x: restX, y: restY });
    }
  }, [trackCursor, isControlled, restX, restY]);

  useEffect(() => {
    if (!trackCursor || isControlled || typeof window === "undefined") return;

    const handlePointerMove = (event: PointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;

      const cx = rect.left + rect.width * 0.46;
      const cy = rect.top + rect.height * 0.43;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const strength = Math.min(1, dist / 180);

      setGaze({
        x: (dx / dist) * REMO_GAZE_LIMITS.maxX * strength,
        y: (dy / dist) * REMO_GAZE_LIMITS.maxY * strength,
      });
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, [svgRef, trackCursor, isControlled]);

  const triggerBlink = (durationMs = 155) => {
    setIsBlinking(true);
    window.setTimeout(() => setIsBlinking(false), durationMs);
  };

  useEffect(() => {
    if (!autoBlink || typeof window === "undefined") return;

    let timer: number;
    const scheduleNext = () => {
      const delay = 3200 + Math.random() * 2800;
      timer = window.setTimeout(() => {
        triggerBlink(145);
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => window.clearTimeout(timer);
  }, [autoBlink]);

  const pupilOffsetX = isControlled
    ? Math.max(-1, Math.min(1, lookX ?? 0)) * REMO_GAZE_LIMITS.maxX
    : gaze.x;
  const pupilOffsetY = isControlled
    ? Math.max(-1, Math.min(1, lookY ?? 0)) * REMO_GAZE_LIMITS.maxY
    : gaze.y;

  return { pupilOffsetX, pupilOffsetY, isBlinking, triggerBlink };
}
