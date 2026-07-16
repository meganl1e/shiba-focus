// Production 64×64 Shiba frames encoded from the user's authorized original
// artwork. No reference image is loaded at runtime.

import type { Coat, Expression } from "@/types";

export const SPRITE_SIZE = 64;

type Pixel = readonly [number, number, number, number];
type Frame = Pixel[][];
type Palette = {
  outline: Pixel;
  coat: Pixel;
  cream: Pixel;
  blush: Pixel;
  tongue: Pixel;
  sparkle: Pixel;
};

const TRANSPARENT: Pixel = [0, 0, 0, 0];
const PALE_GOLD: Pixel = [255, 239, 174, 255];

const PALETTES: Record<Coat, Palette> = {
  red: {
    outline: [139, 62, 32, 255], coat: [234, 166, 95, 255], cream: [243, 227, 192, 255],
    blush: [226, 122, 108, 255], tongue: [210, 92, 92, 255], sparkle: [255, 214, 91, 255],
  },
  cream: {
    outline: [120, 92, 68, 255], coat: [240, 218, 180, 255], cream: [253, 245, 230, 255],
    blush: [220, 110, 100, 255], tongue: [210, 92, 92, 255], sparkle: [255, 214, 91, 255],
  },
  black: {
    outline: [38, 31, 27, 255], coat: [76, 66, 60, 255], cream: [240, 226, 202, 255],
    blush: [220, 100, 90, 255], tongue: [210, 92, 92, 255], sparkle: [255, 214, 91, 255],
  },
};

export const COATS: Array<{ id: Coat; label: string }> = [
  { id: "red", label: "Red" },
  { id: "cream", label: "Cream" },
  { id: "black", label: "Black" },
];

// Palette indexes: transparent, outline, original red coat, cream marking.
const ROWS = [
  "0:64","0:31 1:1 0:22 1:1 0:9","0:30 1:3 0:20 1:3 0:8","0:28 1:2 2:2 1:2 0:18 1:1 2:2 1:2 0:7",
  "0:27 1:1 2:6 1:1 0:15 1:2 2:5 1:1 0:6","0:27 1:1 2:3 3:1 2:3 1:1 0:13 1:1 2:4 3:1 2:2 1:1 0:6",
  "0:26 1:1 2:3 3:4 2:1 1:1 0:13 1:1 2:3 3:2 2:2 1:1 0:6","0:26 1:1 2:3 3:4 2:1 1:1 0:12 1:1 2:3 3:3 2:2 1:1 0:6",
  "0:26 1:1 2:2 3:5 2:2 1:12 2:3 3:4 2:2 1:1 0:6","0:25 1:1 2:2 3:7 2:1 1:1 2:14 3:4 2:2 1:1 0:6",
  "0:25 1:1 2:2 3:7 2:18 3:2 2:2 1:1 0:6","0:25 1:1 2:2 3:5 2:21 3:1 2:2 1:1 0:6",
  "0:25 1:1 2:2 3:4 2:22 3:1 2:2 1:1 0:6","0:25 1:1 2:2 3:3 2:26 1:1 0:6","0:25 1:1 2:2 3:2 2:25 1:3 0:6",
  "0:25 1:1 2:31 1:1 0:6","0:25 1:1 2:31 1:1 0:6","0:25 1:1 2:31 1:1 0:6","0:24 1:1 2:33 1:1 0:5",
  "0:24 1:1 2:16 3:2 2:9 3:2 2:4 1:1 0:5","0:24 1:1 2:16 3:2 2:9 3:2 2:4 1:1 0:5",
  "0:23 1:2 2:16 3:2 2:9 3:2 2:4 1:1 0:5","0:9 1:5 0:8 1:1 2:35 1:1 0:5",
  "0:7 1:2 3:5 1:2 0:6 1:1 2:16 1:2 2:12 1:2 2:3 1:1 0:5","0:6 1:1 3:9 1:1 0:5 1:1 2:16 1:2 2:12 1:2 2:4 1:1 0:4",
  "0:5 1:2 3:9 1:1 0:5 1:1 2:16 1:2 2:12 1:2 2:4 1:1 0:4",
  "0:4 1:1 3:3 2:9 1:1 0:4 1:1 2:8 3:5 2:3 1:2 2:4 3:7 2:1 1:2 2:2 3:2 1:1 0:4",
  "0:3 1:1 3:3 2:11 1:1 0:3 1:1 2:7 3:7 2:7 3:9 2:2 3:4 1:1 0:4",
  "0:3 1:1 3:3 2:3 1:2 2:6 1:1 0:3 1:1 2:5 3:20 1:3 3:8 1:1 0:4",
  "0:2 1:1 3:2 2:4 1:1 2:8 1:1 0:4 1:2 2:3 3:21 1:1 3:9 1:1 0:4",
  "0:2 1:1 3:2 2:4 1:1 2:8 1:1 0:5 1:1 2:3 3:21 1:1 3:9 1:1 0:4",
  "0:2 1:1 3:2 2:4 1:1 2:8 1:1 0:5 1:1 2:3 3:21 1:1 3:9 1:1 0:4",
  "0:2 1:1 3:2 2:4 1:1 2:7 1:9 2:2 3:18 1:3 3:1 1:3 3:5 1:1 0:5",
  "0:2 1:1 3:2 2:5 1:2 2:4 1:1 2:9 1:1 2:3 3:28 1:1 0:5",
  "0:2 1:1 3:2 2:7 1:4 2:15 3:26 1:1 0:6","0:2 1:1 3:2 2:7 1:4 2:11 1:3 2:1 3:26 1:1 0:6",
  "0:3 1:1 3:3 2:27 3:21 1:2 0:7","0:4 1:1 3:3 2:2 1:2 2:25 3:16 1:2 0:9",
  "0:5 1:2 3:2 1:1 2:29 3:11 1:3 0:11","0:6 1:1 3:2 1:1 2:29 3:11 1:1 0:13",
  "0:7 1:2 2:27 3:14 1:1 0:13","0:8 1:1 2:26 3:15 1:1 0:13","0:8 1:1 2:26 3:15 1:1 0:13",
  "0:8 1:1 2:26 3:15 1:1 0:13","0:8 1:1 2:26 3:15 1:1 0:13","0:8 1:1 2:26 3:15 1:1 0:13",
  "0:8 1:1 2:26 3:15 1:1 0:13","0:8 1:1 2:27 3:13 1:1 0:14","0:8 1:1 2:27 3:13 1:1 0:14",
  "0:8 1:1 2:28 3:12 1:1 0:14","0:8 1:1 2:28 3:11 1:2 0:14",
  "0:8 1:1 2:9 1:1 3:2 2:18 3:7 1:2 2:1 1:1 0:14",
  "0:8 1:1 2:9 1:1 3:11 1:1 2:8 3:6 1:1 2:3 1:1 0:14",
  "0:8 1:1 2:9 1:1 3:11 1:1 2:8 3:6 1:1 2:3 1:1 0:14",
  "0:8 1:1 2:8 1:4 3:9 1:1 2:6 1:2 3:4 1:2 2:4 1:1 0:14",
  "0:8 1:1 2:8 1:1 0:2 1:11 2:6 1:6 2:6 1:1 0:14",
  "0:8 1:1 2:7 1:1 0:3 1:1 2:6 1:1 0:2 1:1 2:6 1:2 0:2 1:1 2:7 1:1 0:14",
  "0:8 1:1 2:7 1:1 0:3 1:1 2:6 1:1 0:2 1:1 2:6 1:2 0:2 1:1 2:7 1:1 0:14",
  "0:8 1:1 2:7 1:1 0:3 1:1 2:6 1:1 0:2 1:1 2:6 1:2 0:2 1:1 2:7 1:1 0:14",
  "0:8 1:1 3:7 1:1 0:4 1:1 3:5 1:1 0:2 1:1 3:6 1:2 0:2 1:2 3:6 1:1 0:14",
  "0:9 1:1 3:6 1:1 0:5 1:5 0:4 1:1 3:5 1:2 0:4 1:1 3:5 1:1 0:14",
  "0:10 1:6 0:16 1:5 0:7 1:5 0:15","0:11 1:5 0:16 1:5 0:7 1:5 0:15","0:64",
] as const;

function cloneFrame(frame: Frame): Frame {
  return frame.map((row) => row.map((pixel) => [...pixel] as Pixel));
}

function setPixel(frame: Frame, x: number, y: number, color: Pixel): void {
  if (x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE) frame[y][x] = color;
}

function fillRect(frame: Frame, x: number, y: number, width: number, height: number, color: Pixel): void {
  for (let py = y; py < y + height; py += 1)
    for (let px = x; px < x + width; px += 1) setPixel(frame, px, py, color);
}

function decodeBase(coat: Coat): Frame {
  const palette = PALETTES[coat];
  return ROWS.map((row) => row.split(" ").flatMap((run) => {
    const [index, length] = run.split(":").map(Number);
    const color = index === 1 ? palette.outline : index === 2 ? palette.coat : index === 3 ? palette.cream : TRANSPARENT;
    return Array.from({ length }, () => color);
  }));
}

function clearEyes(frame: Frame, palette: Palette): void {
  fillRect(frame, 39, 23, 2, 4, palette.coat);
  fillRect(frame, 53, 23, 2, 4, palette.coat);
}

function restoreNoseStem(frame: Frame, palette: Palette): void {
  fillRect(frame, 48, 28, 3, 1, palette.outline);
  setPixel(frame, 49, 29, palette.outline);
  setPixel(frame, 49, 30, palette.outline);
  setPixel(frame, 49, 31, palette.outline);
}

function applyExpression(frame: Frame, expression: Exclude<Expression, "idle">, palette: Palette): void {
  if (expression === "focused") {
    clearEyes(frame, palette);
    fillRect(frame, 38, 25, 4, 1, palette.outline);
    fillRect(frame, 52, 25, 4, 1, palette.outline);
    restoreNoseStem(frame, palette);
    return;
  }

  clearEyes(frame, palette);
  for (const x of [46, 47, 48, 50, 51, 52]) setPixel(frame, x, 32, palette.cream);
  restoreNoseStem(frame, palette);

  if (expression === "happy" || expression === "celebrating") {
    for (const [x, y] of [
      [37, 25], [38, 24], [39, 23], [40, 23], [41, 24], [42, 25],
      [51, 25], [52, 24], [53, 23], [54, 23], [55, 24], [56, 25],
    ]) setPixel(frame, x, y, palette.outline);
    setPixel(frame, 47, 32, palette.outline); setPixel(frame, 48, 32, palette.outline);
    setPixel(frame, 50, 32, palette.outline); setPixel(frame, 51, 32, palette.outline);
    setPixel(frame, 37, 29, palette.blush); setPixel(frame, 58, 29, palette.blush);
    if (expression === "celebrating") {
      setPixel(frame, 48, 32, palette.tongue); setPixel(frame, 49, 32, palette.tongue); setPixel(frame, 50, 32, palette.tongue);
    }
    return;
  }

  fillRect(frame, 38, 25, 4, 1, palette.outline);
  fillRect(frame, 52, 25, 4, 1, palette.outline);
  fillRect(frame, 47, 32, 5, 1, palette.outline);
  fillRect(frame, 57, 16, 4, 1, palette.outline);
  setPixel(frame, 59, 17, palette.outline); setPixel(frame, 58, 18, palette.outline);
  fillRect(frame, 57, 19, 4, 1, palette.outline);
}

/**
 * Chunky four-point star sparkle that reads like the drafted celebration
 * sparkles (thick center + short arms). Up/down/left/right only.
 */
function drawStarSparkle(frame: Frame, x: number, y: number, size: number, palette: Palette): void {
  // Match `scripts/generate-owned-shiba-celebration-draft.mjs` exactly.
  const s = palette.sparkle;

  // Soft core
  setPixel(frame, x, y, PALE_GOLD);
  setPixel(frame, x - 1, y, s);
  setPixel(frame, x + 1, y, s);
  setPixel(frame, x, y - 1, s);
  setPixel(frame, x, y + 1, s);
  setPixel(frame, x - 1, y - 1, s);
  setPixel(frame, x + 1, y - 1, s);
  setPixel(frame, x - 1, y + 1, s);
  setPixel(frame, x + 1, y + 1, s);

  // Axis points only (no diagonal arms)
  for (let d = 2; d <= size; d += 1) {
    setPixel(frame, x, y - d, s);
    setPixel(frame, x + d, y, s);
    setPixel(frame, x, y + d, s);
    setPixel(frame, x - d, y, s);
  }
}

function applyCelebrationSparkles(frame: Frame, palette: Palette, phase: number): void {
  // Coordinates copied from the draft generator: bigger, thicker sparkles
  // spaced in open canvas (no left/right random side clusters).
  if (phase % 2 === 0) {
    drawStarSparkle(frame, 8, 12, 4, palette);
    drawStarSparkle(frame, 56, 10, 4, palette);
    drawStarSparkle(frame, 42, 5, 3, palette);
  } else {
    drawStarSparkle(frame, 11, 8, 3, palette);
    drawStarSparkle(frame, 54, 15, 4, palette);
    drawStarSparkle(frame, 47, 6, 3, palette);
  }
}

function clearCelebrationLegacySparkles(frame: Frame): void {
  // Match `clearLegacySparkles()` in the draft generator.
  for (const [x, y] of [
    [58, 17],
    [59, 17],
    [58, 18],
    [57, 18],
    [8, 17],
    [9, 17],
    [8, 18],
    [7, 18],
  ] as const) {
    setPixel(frame, x, y, TRANSPARENT);
  }
}

function makeBlinkFrame(base: Frame, palette: Palette): Frame {
  const frame = cloneFrame(base);
  clearEyes(frame, palette);
  fillRect(frame, 38, 25, 4, 1, palette.outline);
  fillRect(frame, 52, 25, 4, 1, palette.outline);
  return frame;
}

const WALK_LEGS = [
  { xMin: 8, xMax: 17, yMin: 56, yMax: 62 },
  { xMin: 20, xMax: 27, yMin: 56, yMax: 60 },
  { xMin: 30, xMax: 38, yMin: 56, yMax: 62 },
  { xMin: 41, xMax: 49, yMin: 56, yMax: 62 },
];

function makeStrideFrame(base: Frame, offsets: readonly number[]): Frame {
  const frame = cloneFrame(base);
  const moved: Array<{ x: number; y: number; pixel: Pixel }> = [];
  WALK_LEGS.forEach((leg, legIndex) => {
    for (let y = leg.yMin; y <= leg.yMax; y += 1)
      for (let x = leg.xMin; x <= leg.xMax; x += 1) {
        const pixel = base[y][x];
        if (pixel[3] > 0) moved.push({ x: x + offsets[legIndex], y, pixel });
        setPixel(frame, x, y, TRANSPARENT);
      }
  });
  moved.forEach(({ x, y, pixel }) => setPixel(frame, x, y, pixel));
  return frame;
}

function toBuffer(frame: Frame): Uint8ClampedArray {
  return Uint8ClampedArray.from(frame.flatMap((row) => row.flatMap((pixel) => [...pixel])));
}

const frameCache = new Map<string, Uint8ClampedArray[]>();

export function getFrames(coat: Coat, expression: Expression): Uint8ClampedArray[] {
  const key = `${coat}:${expression}`;
  const cached = frameCache.get(key);
  if (cached) return cached;

  const palette = PALETTES[coat];
  const base = decodeBase(coat);
  let frames: Frame[];
  if (expression === "idle") {
    // Same silhouette all frames; up/down comes from bobOffset in the renderer.
    frames = [base, base, base, makeBlinkFrame(base, palette)];
  } else if (expression === "focused") {
    const focused = cloneFrame(base);
    applyExpression(focused, "focused", palette);
    frames = [focused, focused, makeBlinkFrame(focused, palette), focused];
  } else if (expression === "celebrating") {
    // 4-frame celebration: bob comes from bobOffset(expression, frameIndex),
    // while sparkles flicker via phase-specific sparkle placement.
    frames = [0, 1, 2, 3].map((phase) => {
      const f = cloneFrame(base);
      applyExpression(f, "celebrating", palette);
      clearCelebrationLegacySparkles(f);
      applyCelebrationSparkles(f, palette, phase);
      return f;
    });
  } else {
    const frame = cloneFrame(base);
    applyExpression(frame, expression, palette);
    // Duplicate frames so frameIndex advances and bobOffset can alternate.
    frames = [frame, frame, frame, frame];
  }
  const buffers = frames.map(toBuffer);
  frameCache.set(key, buffers);
  return buffers;
}

export function getWalkFrames(coat: Coat): Uint8ClampedArray[] {
  const key = `${coat}:walk`;
  const cached = frameCache.get(key);
  if (cached) return cached;
  const base = decodeBase(coat);
  const buffers = [
    base,
    makeStrideFrame(base, [1, -1, 1, -1]),
    base,
    makeStrideFrame(base, [-1, 1, -1, 1]),
  ].map(toBuffer);
  frameCache.set(key, buffers);
  return buffers;
}

export const FRAME_MS: Record<Expression, number> = {
  idle: 430,
  focused: 480,
  happy: 220,
  celebrating: 220,
  sleepy: 720,
};

export const WALK_FRAME_MS = 140;
/** Peak ±offset applied to each leg in stride frames. */
export const WALK_STRIDE_AMPLITUDE = 1;
/** Frame count in getWalkFrames(). */
export const WALK_CYCLE_FRAMES = 4;
/**
 * Source pixels the body should travel per full walk cycle so planted feet
 * don't skate: two steps × peak-to-peak leg travel (amplitude → opposite).
 */
export const WALK_CYCLE_ADVANCE_PX = WALK_STRIDE_AMPLITUDE * 2 * 2;

/** Whole-source-pixel vertical bob for the renderer (negative = up). */
export function bobOffset(expression: Expression, frameIndex: number): number {
  switch (expression) {
    case "happy":
    case "celebrating":
      return frameIndex % 2 === 0 ? 0 : -2;
    case "idle":
    case "focused":
      return frameIndex % 2 === 0 ? 0 : -2;
    default:
      return 0;
  }
}
