import {
  REMO_BODY_PATH,
  REMO_FACE_GEOMETRY,
  type RemoExtra,
  type RemoEyeStyle,
  type RemoMouthStyle,
} from "./remoConfig";

export function RemoBody({ uid }: { uid: string }) {
  return (
    <g filter={`url(#${uid}-drop)`}>
      <g filter={`url(#${uid}-bevel)`}>
        <path d={REMO_BODY_PATH} fill={`url(#${uid}-body-grad)`} />
        <path d={REMO_BODY_PATH} fill={`url(#${uid}-sheen-grad)`} />
      </g>
      <path d={REMO_BODY_PATH} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="3" />
    </g>
  );
}

function EyePupil({
  cx,
  cy,
  dx,
  dy,
  style,
}: {
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  style: RemoEyeStyle;
}) {
  if (style === "love") {
    return (
      <g
        style={{
          transform: `translate(${(cx + dx * 0.65).toFixed(1)}px, ${(cy + dy * 0.55).toFixed(1)}px)`,
          transition: "transform 75ms ease-out",
        }}
      >
        <path
          d="M 0 18 C -20 4, -22 -14, -9 -17 C -2 -18, 0 -10, 0 -10 C 0 -10, 2 -18, 9 -17 C 22 -14, 20 4, 0 18 Z"
          fill="#eb7da3"
        />
      </g>
    );
  }

  const isSmall = style === "surprised";
  const w = isSmall ? 22 : REMO_FACE_GEOMETRY.pupil.w;
  const h = isSmall ? 34 : style === "annoyed" ? 44 : REMO_FACE_GEOMETRY.pupil.h;
  const rx = w / 2;

  return (
    <rect
      x={cx - w / 2}
      y={cy - h / 2}
      width={w}
      height={h}
      rx={rx}
      fill="#141414"
      style={{
        transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`,
        transition: "transform 75ms ease-out, width 120ms ease, height 120ms ease",
      }}
    />
  );
}

export function RemoEyes({
  uid,
  eyeStyle,
  pupilX,
  pupilY,
  isBlinking,
}: {
  uid: string;
  eyeStyle: RemoEyeStyle;
  pupilX: number;
  pupilY: number;
  isBlinking: boolean;
}) {
  const { leftEye, rightEye } = REMO_FACE_GEOMETRY;

  const renderSingleEye = (side: "left" | "right") => {
    const eye = side === "left" ? leftEye : rightEye;
    const clipId = `${uid}-eye-${side}`;

    if (eyeStyle === "happy" || (eyeStyle === "wink" && side === "right")) {
      return (
        <path
          d={`M ${eye.cx - 28} ${eye.cy + 8} Q ${eye.cx} ${eye.cy - 26} ${eye.cx + 28} ${eye.cy + 8}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="18"
          strokeLinecap="round"
        />
      );
    }

    if (eyeStyle === "sleepy") {
      return (
        <path
          d={`M ${eye.cx - 26} ${eye.cy + 4} Q ${eye.cx} ${eye.cy + 20} ${eye.cx + 26} ${eye.cy + 4}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="16"
          strokeLinecap="round"
        />
      );
    }

    const eyeTransform =
      eyeStyle === "worried"
        ? `rotate(${side === "left" ? -10 : 10} ${eye.cx} ${eye.cy})`
        : eyeStyle === "annoyed"
          ? `rotate(${side === "left" ? 13 : -13} ${eye.cx} ${eye.cy})`
          : eyeStyle === "surprised"
            ? `translate(${eye.cx} ${eye.cy}) scale(1.08 1.1) translate(${-eye.cx} ${-eye.cy})`
            : undefined;

    return (
      <g transform={eyeTransform}>
        <rect x={eye.x} y={eye.y} width={eye.w} height={eye.h} rx={eye.rx} fill="#ffffff" />
        <g clipPath={`url(#${clipId})`}>
          <EyePupil cx={eye.cx} cy={eye.cy} dx={pupilX} dy={pupilY} style={eyeStyle} />
        </g>
        {eyeStyle === "annoyed" && (
          <path
            d={
              side === "left"
                ? `M ${eye.cx - 32} ${eye.y - 6} L ${eye.cx + 34} ${eye.y + 18}`
                : `M ${eye.cx - 34} ${eye.y + 18} L ${eye.cx + 32} ${eye.y - 6}`
            }
            fill="none"
            stroke="#5b5870"
            strokeWidth="13"
            strokeLinecap="round"
          />
        )}
      </g>
    );
  };

  return (
    <g
      style={{
        transformOrigin: "298.5px 162px",
        transform: isBlinking && eyeStyle !== "happy" && eyeStyle !== "sleepy" ? "scaleY(0.12)" : "scaleY(1)",
        transition: "transform 90ms ease",
      }}
    >
      {renderSingleEye("left")}
      {renderSingleEye("right")}
    </g>
  );
}

export function RemoMouth({ mouthStyle }: { mouthStyle: RemoMouthStyle }) {
  const { mouth } = REMO_FACE_GEOMETRY;

  switch (mouthStyle) {
    case "smile":
      return (
        <path
          d={`M ${mouth.cx - 26} ${mouth.cy - 2} Q ${mouth.cx} ${mouth.cy + 22} ${mouth.cx + 26} ${mouth.cy - 2}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="14"
          strokeLinecap="round"
        />
      );
    case "openSmile":
      return (
        <path
          d={`M ${mouth.cx - 28} ${mouth.cy - 6} L ${mouth.cx + 28} ${mouth.cy - 6} Q ${mouth.cx + 28} ${mouth.cy + 26} ${mouth.cx} ${mouth.cy + 26} Q ${mouth.cx - 28} ${mouth.cy + 26} ${mouth.cx - 28} ${mouth.cy - 6} Z`}
          fill="#ffffff"
        />
      );
    case "smallO":
      return <ellipse cx={mouth.cx} cy={mouth.cy + 2} rx="14" ry="15" fill="#ffffff" />;
    case "wavy":
      return (
        <path
          d={`M ${mouth.cx - 28} ${mouth.cy + 6} Q ${mouth.cx - 14} ${mouth.cy - 6} ${mouth.cx} ${mouth.cy + 4} Q ${mouth.cx + 14} ${mouth.cy + 14} ${mouth.cx + 28} ${mouth.cy + 2}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="13"
          strokeLinecap="round"
        />
      );
    case "grumpy":
      return (
        <path
          d={`M ${mouth.cx - 26} ${mouth.cy + 10} Q ${mouth.cx} ${mouth.cy - 10} ${mouth.cx + 26} ${mouth.cy + 10}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="14"
          strokeLinecap="round"
        />
      );
    case "shy":
      return (
        <rect x={mouth.cx - 18} y={mouth.y + 1} width="36" height="14" rx="7" fill="#ffffff" />
      );
    case "flat":
    default:
      return (
        <rect x={mouth.x} y={mouth.y} width={mouth.w} height={mouth.h} rx={mouth.rx} fill="#ffffff" />
      );
  }
}

export function RemoExtras({ extras }: { extras: RemoExtra[] }) {
  if (!extras.length) return null;

  return (
    <g aria-hidden="true">
      {extras.includes("blush") && (
        <g opacity="0.62">
          <ellipse cx="164" cy="238" rx="34" ry="18" fill="#f5a8c4" />
          <ellipse cx="426" cy="238" rx="34" ry="18" fill="#f5a8c4" />
        </g>
      )}
      {extras.includes("sparkle") && (
        <g fill="#f6d57a">
          <path d="M 526 24 L 533 44 L 553 51 L 533 58 L 526 78 L 519 58 L 499 51 L 519 44 Z" />
          <path d="M 118 42 L 122 54 L 134 58 L 122 62 L 118 74 L 114 62 L 102 58 L 114 54 Z" fill="#f3a8c8" />
        </g>
      )}
      {extras.includes("thought") && (
        <g fill="#ffffff" opacity="0.92">
          <circle cx="516" cy="58" r="10" />
          <circle cx="546" cy="30" r="15" />
          <circle cx="582" cy="-2" r="21" />
        </g>
      )}
      {extras.includes("sweat") && (
        <path
          d="M 488 76 C 488 76, 514 114, 514 132 C 514 148, 502 158, 488 158 C 474 158, 462 148, 462 132 C 462 114, 488 76, 488 76 Z"
          fill="#9fd5ee"
          stroke="#ffffff"
          strokeWidth="4"
        />
      )}
      {extras.includes("sleep") && (
        <g fill="#a99cc7" fontWeight="900" fontFamily="Arial, sans-serif">
          <text x="506" y="66" fontSize="34">z</text>
          <text x="542" y="34" fontSize="46">Z</text>
        </g>
      )}
      {extras.includes("anger") && (
        <g
          transform="translate(498 18)"
          fill="none"
          stroke="#eb7c98"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 0 26 Q 22 26 22 0" />
          <path d="M 62 26 Q 40 26 40 0" />
          <path d="M 0 44 Q 22 44 22 70" />
          <path d="M 62 44 Q 40 44 40 70" />
        </g>
      )}
    </g>
  );
}
