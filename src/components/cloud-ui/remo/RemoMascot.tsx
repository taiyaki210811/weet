"use client";

import { useId, useRef } from "react";
import {
  REMO_BODY_GRADIENTS,
  REMO_FACE_GEOMETRY,
  REMO_PRESETS,
  REMO_SIZE_WIDTHS,
  REMO_VIEWBOX,
  type RemoBodyTone,
  type RemoEmotion,
  type RemoExtra,
  type RemoEyeStyle,
  type RemoMouthStyle,
  type RemoSize,
} from "./remoConfig";
import { RemoBody, RemoExtras, RemoEyes, RemoMouth } from "./RemoParts";
import { useRemoGaze } from "./useRemoGaze";

export type RemoMascotProps = {
  /** Emotion preset (controls eye, mouth, extras, and default gaze together) */
  emotion?: RemoEmotion;
  /** Optional individual part overrides */
  eyeStyle?: RemoEyeStyle;
  mouthStyle?: RemoMouthStyle;
  extras?: RemoExtra[];
  /** Optional pastel body gradient tint */
  tone?: RemoBodyTone;
  size?: RemoSize;
  width?: number;
  trackCursor?: boolean;
  autoBlink?: boolean;
  /** Normalized horizontal gaze (-1 = left, 1 = right). Overrides cursor tracking when set. */
  lookX?: number;
  /** Normalized vertical gaze (-1 = up, 1 = down). Overrides cursor tracking when set. */
  lookY?: number;
  className?: string;
  label?: string;
  onClick?: () => void;
};

export function RemoMascot({
  emotion = "neutral",
  eyeStyle,
  mouthStyle,
  extras,
  tone = "default",
  size = "md",
  width,
  trackCursor = true,
  autoBlink = true,
  lookX,
  lookY,
  className = "",
  label = "REMO",
  onClick,
}: RemoMascotProps) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);

  const preset = REMO_PRESETS[emotion] ?? REMO_PRESETS.neutral;
  const resolvedEyeStyle = eyeStyle ?? preset.eyeStyle;
  const resolvedMouthStyle = mouthStyle ?? preset.mouthStyle;
  const resolvedExtras = extras ?? preset.extras;
  const shouldTrack = trackCursor && preset.tracksGaze;
  const palette = REMO_BODY_GRADIENTS[tone] ?? REMO_BODY_GRADIENTS.default;

  const { pupilOffsetX, pupilOffsetY, isBlinking, triggerBlink } = useRemoGaze({
    svgRef,
    trackCursor: shouldTrack,
    lookX,
    lookY,
    defaultLook: preset.defaultLook,
    autoBlink,
  });

  const resolvedWidth = width ?? REMO_SIZE_WIDTHS[size];
  const { leftEye, rightEye } = REMO_FACE_GEOMETRY;

  const handleClick = () => {
    triggerBlink(160);
    onClick?.();
  };

  return (
    <svg
      ref={svgRef}
      viewBox={REMO_VIEWBOX}
      width={resolvedWidth}
      role="img"
      aria-label={`${label} (${preset.label})`}
      className={`remo-mascot ${className}`.trim()}
      onClick={handleClick}
      style={{
        display: "block",
        height: "auto",
        overflow: "visible",
        cursor: "pointer",
        userSelect: "none",
      }}
    >
      <defs>
        <linearGradient id={`${uid}-body-grad`} x1="0%" y1="68%" x2="100%" y2="38%">
          <stop offset="0%" stopColor={palette[0]} />
          <stop offset="28%" stopColor={palette[1]} />
          <stop offset="56%" stopColor={palette[2]} />
          <stop offset="82%" stopColor={palette[3]} />
          <stop offset="100%" stopColor={palette[4]} />
        </linearGradient>

        <linearGradient id={`${uid}-sheen-grad`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.62)" />
          <stop offset="48%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(160,152,140,0.08)" />
        </linearGradient>

        <filter id={`${uid}-drop`} x="-14%" y="-14%" width="132%" height="145%">
          <feDropShadow dx="10" dy="22" stdDeviation="16" floodColor="#7c7585" floodOpacity="0.22" />
        </filter>

        <filter id={`${uid}-bevel`} x="-8%" y="-8%" width="116%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="8" result="blur" />
          <feOffset dx="0" dy="7" in="blur" result="offsetBlur" />
          <feComposite in="SourceAlpha" in2="offsetBlur" operator="out" result="innerTop" />
          <feFlood floodColor="#ffffff" floodOpacity="0.6" result="light" />
          <feComposite in="light" in2="innerTop" operator="in" result="topHighlight" />
          <feOffset dx="0" dy="-9" in="blur" result="offsetBot" />
          <feComposite in="SourceAlpha" in2="offsetBot" operator="out" result="innerBot" />
          <feFlood floodColor="#8b8378" floodOpacity="0.22" result="shade" />
          <feComposite in="shade" in2="innerBot" operator="in" result="botShade" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="topHighlight" />
            <feMergeNode in="botShade" />
          </feMerge>
        </filter>

        <clipPath id={`${uid}-eye-left`}>
          <rect x={leftEye.x} y={leftEye.y} width={leftEye.w} height={leftEye.h} rx={leftEye.rx} />
        </clipPath>
        <clipPath id={`${uid}-eye-right`}>
          <rect
            x={rightEye.x}
            y={rightEye.y}
            width={rightEye.w}
            height={rightEye.h}
            rx={rightEye.rx}
          />
        </clipPath>
      </defs>

      <RemoBody uid={uid} />
      <RemoExtras extras={resolvedExtras} />
      <RemoEyes
        uid={uid}
        eyeStyle={resolvedEyeStyle}
        pupilX={pupilOffsetX}
        pupilY={pupilOffsetY}
        isBlinking={isBlinking}
      />
      <RemoMouth mouthStyle={resolvedMouthStyle} />
    </svg>
  );
}
