// Pixel-art Shiba, procedurally drawn into RGBA buffers — no image assets.
// Ported from sprite-lab/sprite-core.js. Body/outline/face are layered;
// each coat palette drives all color choices.

import type { Expression, Coat } from "@/types";

export const SPRITE_SIZE = 32;
const S = SPRITE_SIZE;

type RGB = number[];

interface Palette {
  coat: RGB;
  coatSh: RGB;
  cream: RGB;
  creamSh: RGB;
  dark: RGB;
  outline: RGB;
  accent: RGB;
}

const PALETTES: Record<Coat, Palette> = {
  red: {
    coat: [233, 158, 86], coatSh: [212, 128, 62],
    cream: [250, 233, 206], creamSh: [231, 208, 176],
    dark: [60, 44, 34], outline: [60, 44, 34],
    accent: [235, 95, 82],
  },
  cream: {
    coat: [240, 218, 180], coatSh: [221, 193, 150],
    cream: [253, 245, 230], creamSh: [236, 222, 198],
    dark: [98, 74, 56], outline: [120, 92, 68],
    accent: [220, 110, 100],
  },
  black: {
    coat: [76, 66, 60], coatSh: [52, 45, 40],
    cream: [240, 226, 202], creamSh: [216, 198, 168],
    dark: [30, 26, 24], outline: [38, 31, 27],
    accent: [220, 100, 90],
  },
};

export const COATS: Array<{ id: Coat; label: string }> = [
  { id: "red", label: "Red" },
  { id: "cream", label: "Cream" },
  { id: "black", label: "Black" },
];

// ---- pixel primitives (matching sprite-core.js semantics) ----

function setPx(buf: Uint8ClampedArray, x: number, y: number, rgb: RGB, a = 255): void {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= S || y >= S || a <= 0) return;
  const i = (y * S + x) * 4;
  if (a >= 255) {
    buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = 255;
    return;
  }
  const af = a / 255, ia = 1 - af;
  buf[i]     = Math.round(rgb[0] * af + buf[i]     * ia);
  buf[i + 1] = Math.round(rgb[1] * af + buf[i + 1] * ia);
  buf[i + 2] = Math.round(rgb[2] * af + buf[i + 2] * ia);
  buf[i + 3] = Math.max(buf[i + 3], Math.round(a + buf[i + 3] * ia));
}

function clearPx(buf: Uint8ClampedArray, x: number, y: number): void {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  buf[(y * S + x) * 4 + 3] = 0;
}

function fillRect(buf: Uint8ClampedArray, x: number, y: number, w: number, h: number, rgb: RGB): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      setPx(buf, xx, yy, rgb);
}

function fillEllipse(buf: Uint8ClampedArray, cx: number, cy: number, rx: number, ry: number, rgb: RGB): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPx(buf, x, y, rgb);
    }
}

function clearEllipse(buf: Uint8ClampedArray, cx: number, cy: number, rx: number, ry: number): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) clearPx(buf, x, y);
    }
}

// Recolor coat→cream within an ellipse, following the silhouette exactly.
function recolor(buf: Uint8ClampedArray, cx: number, cy: number, rx: number, ry: number, from: RGB, to: RGB): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const i = (y * S + x) * 4;
      if (buf[i + 3] > 0
          && Math.abs(buf[i]     - from[0]) < 12
          && Math.abs(buf[i + 1] - from[1]) < 12
          && Math.abs(buf[i + 2] - from[2]) < 12)
        setPx(buf, x, y, to);
    }
}

// 4-connectivity (diagonal-connected) thin outline.
function addOutline(buf: Uint8ClampedArray, rgb: RGB): void {
  const a = new Uint8Array(S * S);
  for (let p = 0; p < S * S; p++) a[p] = buf[p * 4 + 3] > 0 ? 1 : 0;
  const N: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (a[y * S + x]) continue;
      for (const [dx, dy] of N) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < S && ny < S && a[ny * S + nx]) {
          setPx(buf, x, y, rgb);
          break;
        }
      }
    }
}

// ---- pose: side-body, front-facing head ----

interface TailCoords {
  pts: readonly [number, number, number][];
  cream: readonly [number, number];
  hole: readonly [number, number];
}

// Default resting tail position.
const TAIL_DEFAULT: TailCoords = {
  pts:   [[9,21,2.0],[7,19,2.1],[6,17,2.1],[7,14,2.0],[9,13,1.9],[11,14,1.7],[12,16,1.5],[11,18,1.3]],
  cream: [12, 14],
  hole:  [8.5, 17],
};

// Wag frames: outer base unchanged; only the inner curl tip shifts ±1–2px
// so the tip wags without the curl mass drifting into the head area.
const TAIL_WAG: [TailCoords, TailCoords] = [
  { // phase 0 — tip swings right: upper inner curl +1..+2 right
    pts:   [[9,21,2.0],[7,19,2.1],[6,17,2.1],[7,14,2.0],[11,13,1.9],[12,14,1.7],[12,16,1.5],[11,18,1.3]],
    cream: [13,14],
    hole:  [8.5,17],
  },
  { // phase 1 — tip swings left: inner curl -1 left
    pts:   [[9,21,2.0],[7,19,2.1],[6,17,2.1],[7,14,2.0],[8,13,1.9],[10,14,1.7],[11,16,1.5],[10,18,1.3]],
    cream: [11,13],
    hole:  [8.5,17],
  },
];

function drawBody(buf: Uint8ClampedArray, P: Palette, tail: TailCoords = TAIL_DEFAULT): void {
  // Tail — compact Shiba curl toward the body
  for (const [x, y, r] of tail.pts)
    fillEllipse(buf, x, y, r, r, P.coat);
  fillEllipse(buf, tail.cream[0], tail.cream[1], 1.0, 1.0, P.cream);
  clearEllipse(buf, tail.hole[0], tail.hole[1], 1.3, 1.3);

  // Body — rounder, chunkier, bigger haunches
  fillEllipse(buf, 9, 21, 5.5, 5.5, P.coat);
  fillEllipse(buf, 14, 21, 7.5, 5.5, P.coat);
  fillEllipse(buf, 19, 23, 4.5, 4.5, P.coat);
  fillEllipse(buf, 19, 18, 4.5, 2.5, P.coat);

  // Cream chest bib + underbelly
  recolor(buf, 21, 23, 4, 4.5, P.coat, P.cream);
  recolor(buf, 13, 26.5, 5, 1.5, P.coat, P.cream);

  // Legs — near pair wider; far pair a 1px shadowed sliver behind
  const leg = (x: number, near: boolean) => {
    const w = near ? 2 : 1, top = near ? 23 : 24;
    fillRect(buf, x, top, w, 29 - top, near ? P.coat : P.coatSh);
    fillRect(buf, x, 27, w, 2, near ? P.cream : P.creamSh);
  };
  leg(10, false); leg(8, true);   // rear pair
  leg(18, false); leg(16, true);  // front pair

  // Head — front-facing, big
  fillEllipse(buf, 20, 10, 7.5, 7.5, P.coat);

  // Ears — explicit rows for clean pointy triangles
  for (const [y, a, b] of [[1,25,26],[2,25,26],[3,24,26],[4,24,26],[5,23,26],[6,23,26],[7,22,26],[8,22,26]]) {
    fillRect(buf, a, y, b - a + 1, 1, P.coat);
    fillRect(buf, 40 - b, y, b - a + 1, 1, P.coat);
  }

  // Cream muzzle
  fillEllipse(buf, 20, 13, 5.5, 3.2, P.cream);

  // Thin 4-connected outline
  addOutline(buf, P.outline);
}

// ---- face (drawn after outline so features sit on top) ----

const WHITE = [255, 255, 255];
const SPARKLE = [255, 220, 60];

function drawFace(buf: Uint8ClampedArray, P: Palette, expr: Expression, blink: boolean): void {
  // Mayu (eyebrow) spots — cream on coat; near-invisible on cream coat (accepted)
  fillRect(buf, 15, 6, 2, 1, P.cream);
  fillRect(buf, 24, 6, 2, 1, P.cream);

  // Eyes — left block x=16-17, right block x=23-24, both at y=8-9
  if (blink) {
    fillRect(buf, 16, 9, 2, 1, P.dark);
    fillRect(buf, 23, 9, 2, 1, P.dark);
  } else if (expr === "happy" || expr === "celebrating") {
    // ^^ arcs
    setPx(buf, 15, 9, P.dark); setPx(buf, 16, 8, P.dark); setPx(buf, 17, 8, P.dark); setPx(buf, 18, 9, P.dark);
    setPx(buf, 22, 9, P.dark); setPx(buf, 23, 8, P.dark); setPx(buf, 24, 8, P.dark); setPx(buf, 25, 9, P.dark);
  } else if (expr === "focused") {
    fillRect(buf, 16, 8, 2, 1, P.dark); setPx(buf, 16, 8, WHITE, 210);
    fillRect(buf, 23, 8, 2, 1, P.dark); setPx(buf, 23, 8, WHITE, 210);
  } else if (expr === "sleepy") {
    fillRect(buf, 16, 9, 2, 1, P.dark); setPx(buf, 15, 8, P.dark); setPx(buf, 18, 8, P.dark);
    fillRect(buf, 23, 9, 2, 1, P.dark); setPx(buf, 22, 8, P.dark); setPx(buf, 25, 8, P.dark);
  } else {
    // idle — round open eyes + glint
    fillRect(buf, 16, 8, 2, 2, P.dark); setPx(buf, 16, 8, WHITE, 210);
    fillRect(buf, 23, 8, 2, 2, P.dark); setPx(buf, 23, 8, WHITE, 210);
  }

  // Nose
  fillRect(buf, 19, 11, 3, 1, P.dark);
  setPx(buf, 20, 12, P.dark);

  // Mouth
  if (expr === "celebrating") {
    setPx(buf, 19, 13, P.dark); setPx(buf, 20, 13, P.dark); setPx(buf, 21, 13, P.dark);
    setPx(buf, 19, 14, P.accent); setPx(buf, 20, 14, P.accent); setPx(buf, 21, 14, P.accent);
  } else if (expr === "sleepy") {
    fillRect(buf, 19, 13, 3, 1, P.dark);
  } else {
    // gentle smile corners
    setPx(buf, 19, 13, P.dark);
    setPx(buf, 21, 13, P.dark);
  }

  // Blush — happy and celebrating
  if (expr === "happy" || expr === "celebrating") {
    setPx(buf, 14, 11, P.accent, 170); setPx(buf, 13, 12, P.accent, 120);
    setPx(buf, 26, 11, P.accent, 170); setPx(buf, 27, 12, P.accent, 120);
  }
}

function drawSparkles(buf: Uint8ClampedArray, frame: number): void {
  const spots = frame === 0 ? [[5,6],[27,8],[6,23]] : [[27,6],[4,10],[26,23]];
  for (const [x, y] of spots) {
    setPx(buf, x, y, SPARKLE);
    setPx(buf, x - 1, y, SPARKLE); setPx(buf, x + 1, y, SPARKLE);
    setPx(buf, x, y - 1, SPARKLE); setPx(buf, x, y + 1, SPARKLE);
  }
}

function drawZ(buf: Uint8ClampedArray, P: Palette, frame: number): void {
  const x = 25, y = 3 - (frame % 2);
  fillRect(buf, x, y, 3, 1, P.dark);
  setPx(buf, x + 1, y + 1, P.dark);
  fillRect(buf, x, y + 2, 3, 1, P.dark);
}

// ---- frame cache ----

// Body (coat+outline, no face) is expensive; cache it per coat.
const _bodyCache = new Map<Coat, Uint8ClampedArray>();

function getBody(coat: Coat): Uint8ClampedArray {
  const cached = _bodyCache.get(coat);
  if (cached) return cached;
  const buf = new Uint8ClampedArray(S * S * 4);
  drawBody(buf, PALETTES[coat]);
  _bodyCache.set(coat, buf);
  return buf;
}

function buildFrame(
  coat: Coat,
  expr: Expression,
  opts: { blink?: boolean; sparkle?: number; z?: number } = {},
): Uint8ClampedArray {
  const buf = getBody(coat).slice();
  const P = PALETTES[coat];
  drawFace(buf, P, expr, !!opts.blink);
  if (opts.sparkle !== undefined) drawSparkles(buf, opts.sparkle);
  if (opts.z !== undefined) drawZ(buf, P, opts.z);
  return buf;
}

const _frameCache = new Map<string, Uint8ClampedArray[]>();

/**
 * Preview-only: renders a single idle frame with the tail rotated ±12°
 * around its base (9, 21) so the wag looks like a side-to-side arc rather
 * than a vertical lift. Review at /preview before wiring into getFrames.
 */
export function buildWagFrame(coat: Coat, wagPhase: 0 | 1): Uint8ClampedArray {
  const P = PALETTES[coat];
  const buf = new Uint8ClampedArray(S * S * 4);
  drawBody(buf, P, TAIL_WAG[wagPhase]);
  drawFace(buf, P, "idle", false);
  return buf;
}

export function getFrames(coat: Coat, expr: Expression): Uint8ClampedArray[] {
  const key = `${coat}:${expr}`;
  const cached = _frameCache.get(key);
  if (cached) return cached;

  let frames: Uint8ClampedArray[];
  if (expr === "idle" || expr === "focused") {
    frames = [
      buildFrame(coat, expr),
      buildFrame(coat, expr),
      buildFrame(coat, expr),
      buildFrame(coat, expr, { blink: true }),
    ];
  } else if (expr === "happy") {
    frames = [buildFrame(coat, "happy"), buildFrame(coat, "happy")];
  } else if (expr === "celebrating") {
    frames = [
      buildFrame(coat, "celebrating", { sparkle: 0 }),
      buildFrame(coat, "celebrating", { sparkle: 1 }),
    ];
  } else {
    // sleepy
    frames = [
      buildFrame(coat, "sleepy", { z: 0 }),
      buildFrame(coat, "sleepy", { z: 1 }),
    ];
  }

  _frameCache.set(key, frames);
  return frames;
}

// ---- animation metadata (unchanged) ----

export const FRAME_MS: Record<Expression, number> = {
  idle: 430,
  focused: 480,
  happy: 200,
  celebrating: 150,
  sleepy: 720,
};

export function bobOffset(expr: Expression, frameIndex: number): number {
  switch (expr) {
    case "happy":
      return frameIndex % 2 === 0 ? 0 : -2;
    case "celebrating":
      return frameIndex % 2 === 0 ? -1 : -3;
    case "idle":
    case "focused":
      return frameIndex % 2 === 0 ? 0 : -1;
    default:
      return 0;
  }
}
