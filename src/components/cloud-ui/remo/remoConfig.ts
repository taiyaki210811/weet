export type RemoEmotion =
  | "neutral"
  | "happy"
  | "excited"
  | "thinking"
  | "sleepy"
  | "surprised"
  | "worried"
  | "annoyed"
  | "wink"
  | "love"
  | "blush";

export type RemoEyeStyle =
  | "normal"
  | "happy"
  | "sleepy"
  | "surprised"
  | "worried"
  | "annoyed"
  | "wink"
  | "love";
export type RemoMouthStyle = "flat" | "smile" | "openSmile" | "smallO" | "wavy" | "grumpy" | "shy";
export type RemoExtra = "blush" | "sparkle" | "thought" | "sweat" | "sleep" | "anger";
export type RemoBodyTone = "default" | "sunset" | "mint" | "lavender";
export type RemoSize = "sm" | "small" | "md" | "lg";

export type RemoEmotionPreset = {
  label: string;
  eyeStyle: RemoEyeStyle;
  mouthStyle: RemoMouthStyle;
  extras: RemoExtra[];
  /** Optional default gaze when cursor tracking is off or overridden */
  defaultLook?: { x: number; y: number };
  /** Whether the black pupils respond to cursor/gaze movement */
  tracksGaze: boolean;
};

// Exact silhouette extracted from the REMO character reference image (viewBox 0 0 644 374)
export const REMO_BODY_PATH =
  "M 0.0 256.0 C -1.2 264.8, -0.7 275.5, 0.0 283.0 C 0.6 289.4, 1.5 295.1, 4.0 301.0 C 7.7 309.7, 14.2 325.2, 22.0 335.0 C 29.8 344.8, 42.3 354.2, 51.0 360.0 C 58.3 364.9, 66.2 367.7, 74.0 370.0 C 81.8 372.3, 89.5 374.0, 98.0 374.0 C 179.0 374.3, 477.3 374.5, 560.0 372.0 C 572.7 371.6, 584.2 364.7, 594.0 359.0 C 603.8 353.3, 612.0 346.0, 619.0 338.0 C 626.0 330.0, 631.8 320.7, 636.0 311.0 C 640.2 301.3, 643.0 290.7, 644.0 280.0 C 645.0 269.3, 644.3 257.5, 642.0 247.0 C 639.7 236.5, 635.2 226.0, 630.0 217.0 C 624.8 208.0, 619.0 200.1, 611.0 193.0 C 602.2 185.2, 584.8 179.3, 577.0 170.0 C 569.2 160.7, 569.7 147.3, 564.0 137.0 C 558.3 126.7, 551.7 117.0, 543.0 108.0 C 534.2 98.8, 519.7 88.0, 511.0 82.0 C 504.6 77.5, 498.3 74.7, 491.0 72.0 C 483.3 69.2, 472.0 69.7, 465.0 65.0 C 458.0 60.3, 455.5 50.6, 449.0 44.0 C 441.3 36.2, 428.2 24.3, 419.0 18.0 C 411.0 12.5, 402.5 9.0, 394.0 6.0 C 385.5 3.0, 377.3 0.4, 368.0 0.0 C 350.7 -0.8, 307.5 -0.5, 290.0 1.0 C 280.2 1.8, 271.2 5.7, 263.0 9.0 C 254.9 12.3, 248.0 15.7, 241.0 21.0 C 233.0 27.0, 222.8 35.4, 215.0 45.0 C 206.7 55.3, 198.5 76.5, 191.0 83.0 C 185.4 87.8, 177.2 82.8, 170.0 84.0 C 162.8 85.2, 155.2 86.5, 148.0 90.0 C 138.8 94.5, 123.8 103.2, 115.0 111.0 C 106.4 118.6, 99.8 128.3, 95.0 137.0 C 90.3 145.4, 88.5 157.7, 86.0 163.0 C 84.7 165.7, 82.7 167.7, 80.0 169.0 C 73.8 172.0, 58.8 174.8, 49.0 181.0 C 39.0 187.3, 27.0 198.8, 20.0 207.0 C 14.0 214.0, 10.3 221.8, 7.0 230.0 C 3.7 238.2, 1.2 247.2, 0.0 256.0 Z";

export const REMO_VIEWBOX = "-24 -28 692 438";

export const REMO_SIZE_WIDTHS: Record<RemoSize, number> = {
  sm: 52,
  small: 52,
  md: 148,
  lg: 236,
};

export const REMO_GAZE_LIMITS = {
  maxX: 11,
  maxY: 17,
  restX: -9,
  restY: -12,
};

export const REMO_FACE_GEOMETRY = {
  leftEye: { x: 193, y: 111, w: 60, h: 102, rx: 30, cx: 223, cy: 162 },
  rightEye: { x: 344, y: 111, w: 60, h: 102, rx: 30, cx: 374, cy: 162 },
  pupil: { w: 30, h: 54, rx: 15 },
  mouth: { x: 246, y: 246, w: 63, h: 16, rx: 8, cx: 277.5, cy: 254 },
};

export const REMO_BODY_GRADIENTS: Record<RemoBodyTone, string[]> = {
  default: ["#bce5f2", "#c5d9dc", "#d3d1c4", "#e4d6bb", "#ebe1c9"],
  sunset: ["#f7cde1", "#f4d1dc", "#f3dcc9", "#f8e2bf", "#fce8c9"],
  mint: ["#bfead9", "#cde9e2", "#d8e5dc", "#e3ead7", "#ecf2dd"],
  lavender: ["#cfc8f5", "#d8d1f2", "#e1d6eb", "#ebdaea", "#f3e1ec"],
};

export const REMO_PRESETS: Record<RemoEmotion, RemoEmotionPreset> = {
  neutral: {
    label: "ふつう",
    eyeStyle: "normal",
    mouthStyle: "flat",
    extras: [],
    defaultLook: { x: -0.75, y: -0.7 },
    tracksGaze: true,
  },
  happy: {
    label: "うれしい",
    eyeStyle: "happy",
    mouthStyle: "smile",
    extras: ["blush"],
    tracksGaze: false,
  },
  excited: {
    label: "わくわく",
    eyeStyle: "normal",
    mouthStyle: "openSmile",
    extras: ["blush", "sparkle"],
    defaultLook: { x: 0, y: -0.35 },
    tracksGaze: true,
  },
  thinking: {
    label: "かんがえちゅう",
    eyeStyle: "normal",
    mouthStyle: "flat",
    extras: ["thought"],
    defaultLook: { x: 0.75, y: -0.75 },
    tracksGaze: true,
  },
  sleepy: {
    label: "ねむい",
    eyeStyle: "sleepy",
    mouthStyle: "smallO",
    extras: ["sleep"],
    defaultLook: { x: 0, y: 0.5 },
    tracksGaze: false,
  },
  surprised: {
    label: "びっくり",
    eyeStyle: "surprised",
    mouthStyle: "smallO",
    extras: ["sparkle"],
    defaultLook: { x: 0, y: 0 },
    tracksGaze: true,
  },
  worried: {
    label: "こまった",
    eyeStyle: "worried",
    mouthStyle: "wavy",
    extras: ["sweat"],
    defaultLook: { x: -0.3, y: 0.35 },
    tracksGaze: true,
  },
  annoyed: {
    label: "イライラ",
    eyeStyle: "annoyed",
    mouthStyle: "grumpy",
    extras: ["anger"],
    defaultLook: { x: -0.25, y: 0.05 },
    tracksGaze: true,
  },
  wink: {
    label: "ウィンク",
    eyeStyle: "wink",
    mouthStyle: "smile",
    extras: ["blush"],
    defaultLook: { x: 0, y: -0.1 },
    tracksGaze: true,
  },
  love: {
    label: "すき",
    eyeStyle: "love",
    mouthStyle: "smile",
    extras: ["blush", "sparkle"],
    tracksGaze: true,
  },
  blush: {
    label: "てれ",
    eyeStyle: "normal",
    mouthStyle: "shy",
    extras: ["blush"],
    defaultLook: { x: 0.55, y: 0.35 },
    tracksGaze: true,
  },
};

export const REMO_EMOTIONS = Object.keys(REMO_PRESETS) as RemoEmotion[];
