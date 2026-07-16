/**
 * Review-only 64×64 bunny idle prototype (breath + blink).
 * Independently designed geometry — references used for broad style only.
 * Does not touch production sprite code.
 */
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const SIZE = 64;

// Warm restrained palette: outline → shadow → coat → cream → pink accent.
const TRANSPARENT = [0, 0, 0, 0];
const OUTLINE = [108, 72, 50, 255];
const COAT_SH = [204, 178, 148, 255];
const COAT = [232, 212, 184, 255];
const CREAM = [248, 238, 222, 255];
const PINK = [226, 152, 146, 255];

const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");

function blank() {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => [...TRANSPARENT]),
  );
}

function cloneFrame(frame) {
  return frame.map((row) => row.map((pixel) => [...pixel]));
}

function setPixel(frame, x, y, color) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) frame[y][x] = [...color];
}

function getPixel(frame, x, y) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return TRANSPARENT;
  return frame[y][x];
}

function isTransparent(pixel) {
  return pixel[3] === 0;
}

function sameColor(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function fillRect(frame, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy += 1)
    for (let xx = x; xx < x + w; xx += 1) setPixel(frame, xx, yy, color);
}

function fillEllipse(frame, cx, cy, rx, ry, color) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPixel(frame, x, y, color);
    }
  }
}

function clearEllipse(frame, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPixel(frame, x, y, TRANSPARENT);
    }
  }
}

/** Tall rabbit ear: long oval with a soft tip, pink canal. */
function drawEar(frame, cx, tipY, baseY, halfW, outer, inner) {
  const midY = (tipY + baseY) / 2;
  const h = baseY - tipY;
  fillEllipse(frame, cx, midY, halfW + 0.4, h * 0.52, outer);
  fillEllipse(frame, cx, tipY + 4, halfW - 0.6, 5, outer);
  fillEllipse(frame, cx, midY + 1, halfW - 1.5, h * 0.4, inner);
  fillEllipse(frame, cx, tipY + 6, halfW - 2.2, 3.5, inner);
}

/**
 * Seated rabbit, body facing right, head turned toward viewer.
 * Defining traits: tall ears, cotton tail, strong hind haunch, soft muzzle.
 */
export function drawBunny() {
  const frame = blank();

  // --- Tail (cotton puff, rear-left, clear attachment) ---
  fillEllipse(frame, 10, 36, 6, 5.6, CREAM);
  fillEllipse(frame, 11, 37, 4, 3.6, COAT);
  fillEllipse(frame, 9, 35, 2.2, 2, CREAM);

  // --- Hind haunch (species mass — rabbits carry weight here) ---
  fillEllipse(frame, 17, 43, 10.5, 9.5, COAT);
  fillEllipse(frame, 16, 46, 7.5, 6, COAT_SH);

  // --- Body oval ---
  fillEllipse(frame, 24, 40, 13.5, 11, COAT);
  // Belly / chest cream
  fillEllipse(frame, 28, 43, 9.5, 7.5, CREAM);
  fillEllipse(frame, 21, 46, 7, 4.5, COAT_SH);
  fillEllipse(frame, 26, 45, 5.5, 3.5, CREAM);

  // --- Front torso bridging to head ---
  fillEllipse(frame, 35, 37, 10, 9.5, COAT);
  fillEllipse(frame, 37, 41, 6.5, 5.5, CREAM);

  // --- Head (round, soft muzzle) ---
  fillEllipse(frame, 41, 26, 12.2, 11, COAT);
  fillEllipse(frame, 45, 29, 8.2, 7.2, CREAM);
  fillEllipse(frame, 41, 27, 5.5, 4.5, COAT);

  // --- Ears (tall, staggered, gap between them) ---
  drawEar(frame, 32, 1, 19, 4.0, COAT, PINK);
  drawEar(frame, 43, 0, 18, 4.4, COAT, PINK);
  // Gap so ears don't fuse into one mass
  clearEllipse(frame, 37.5, 8, 1.4, 4.5);
  // Ear bases tuck into crown
  fillEllipse(frame, 32, 17, 3.6, 3.2, COAT);
  fillEllipse(frame, 43, 16, 3.8, 3.2, COAT);

  // --- Legs / paws (load-bearing, readable attachments) ---
  fillEllipse(frame, 14, 52, 5.8, 3.4, COAT);
  fillEllipse(frame, 14, 53, 4.6, 2.2, CREAM);
  fillEllipse(frame, 23, 53, 4.8, 3.0, COAT);
  fillEllipse(frame, 23, 54, 3.6, 1.8, CREAM);
  fillEllipse(frame, 34, 52, 4.4, 2.9, COAT);
  fillEllipse(frame, 34, 53, 3.3, 1.8, CREAM);
  fillEllipse(frame, 41, 51, 4.0, 2.7, COAT);
  fillEllipse(frame, 41, 52, 2.9, 1.6, CREAM);

  // Negative space between paw clusters
  clearEllipse(frame, 29, 54.5, 1.8, 1.5);
  clearEllipse(frame, 18.5, 55, 1.2, 1.0);

  // --- Face (minimal, high-contrast, readable at 1×) ---
  fillRect(frame, 36, 24, 2, 3, OUTLINE);
  fillRect(frame, 49, 24, 2, 3, OUTLINE);
  setPixel(frame, 36, 24, CREAM);
  setPixel(frame, 49, 24, CREAM);
  // Nose + tiny mouth
  setPixel(frame, 44, 30, OUTLINE);
  setPixel(frame, 45, 30, OUTLINE);
  setPixel(frame, 44, 31, OUTLINE);
  setPixel(frame, 43, 32, OUTLINE);
  setPixel(frame, 45, 32, OUTLINE);
  // Soft blush
  setPixel(frame, 34, 30, PINK);
  setPixel(frame, 51, 30, PINK);

  applyOutline(frame);

  // Re-assert face after outline
  fillRect(frame, 36, 24, 2, 3, OUTLINE);
  fillRect(frame, 49, 24, 2, 3, OUTLINE);
  setPixel(frame, 36, 24, CREAM);
  setPixel(frame, 49, 24, CREAM);
  setPixel(frame, 44, 30, OUTLINE);
  setPixel(frame, 45, 30, OUTLINE);
  setPixel(frame, 44, 31, OUTLINE);
  setPixel(frame, 43, 32, OUTLINE);
  setPixel(frame, 45, 32, OUTLINE);
  setPixel(frame, 34, 30, PINK);
  setPixel(frame, 51, 30, PINK);

  return frame;
}

function applyOutline(frame) {
  const solid = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!isTransparent(getPixel(frame, x, y))) solid.push([x, y]);
    }
  }

  const candidates = new Set();
  for (const [x, y] of solid) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      if (isTransparent(getPixel(frame, nx, ny))) candidates.add(`${nx},${ny}`);
    }
  }

  for (const key of candidates) {
    const [x, y] = key.split(",").map(Number);
    setPixel(frame, x, y, OUTLINE);
  }
}

/**
 * Breath without silhouette stretch: outer envelope stays fixed.
 * Lift cream chest/belly fill by 1px; restore outline + paw baseline.
 */
export function makeBreathFrame(base) {
  const outlineMask = blank();
  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1)
      if (sameColor(getPixel(base, x, y), OUTLINE)) setPixel(outlineMask, x, y, OUTLINE);

  const frame = cloneFrame(base);
  const moved = [];

  for (let y = 28; y <= 48; y += 1) {
    for (let x = 14; x <= 46; x += 1) {
      const pixel = getPixel(base, x, y);
      if (sameColor(pixel, CREAM) || sameColor(pixel, COAT_SH)) {
        moved.push({ x, y: y - 1, pixel });
        setPixel(frame, x, y, COAT);
      }
    }
  }

  for (const { x, y, pixel } of moved) {
    if (y < 0 || y >= SIZE) continue;
    if (sameColor(getPixel(outlineMask, x, y), OUTLINE)) continue;
    setPixel(frame, x, y, pixel);
  }

  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1)
      if (sameColor(getPixel(outlineMask, x, y), OUTLINE)) setPixel(frame, x, y, OUTLINE);

  for (let y = 50; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1) setPixel(frame, x, y, getPixel(base, x, y));

  return frame;
}

export function makeBlinkFrame(base) {
  const frame = cloneFrame(base);

  for (const [ex, ey] of [
    [36, 24],
    [37, 24],
    [36, 25],
    [37, 25],
    [36, 26],
    [37, 26],
    [49, 24],
    [50, 24],
    [49, 25],
    [50, 25],
    [49, 26],
    [50, 26],
  ]) {
    setPixel(frame, ex, ey, COAT);
  }

  for (let x = 35; x <= 38; x += 1) setPixel(frame, x, 25, OUTLINE);
  for (let x = 48; x <= 51; x += 1) setPixel(frame, x, 25, OUTLINE);

  return frame;
}

function frameBuffer(frame) {
  return Buffer.from(frame.flat(2));
}

function horizontalSheet(frames) {
  const sheet = Buffer.alloc(SIZE * frames.length * SIZE * 4);
  const sheetWidth = SIZE * frames.length;

  frames.forEach((frame, frameIndex) => {
    const source = frameBuffer(frame);
    for (let y = 0; y < SIZE; y += 1) {
      const sourceStart = y * SIZE * 4;
      const targetStart = (y * sheetWidth + frameIndex * SIZE) * 4;
      source.copy(sheet, targetStart, sourceStart, sourceStart + SIZE * 4);
    }
  });

  return sheet;
}

function scaledFrameBuffer(frame, scale) {
  const outputSize = SIZE * scale;
  const output = Buffer.alloc(outputSize * outputSize * 4);

  for (let y = 0; y < outputSize; y += 1) {
    for (let x = 0; x < outputSize; x += 1) {
      const pixel = frame[Math.floor(y / scale)][Math.floor(x / scale)];
      output.set(pixel, (y * outputSize + x) * 4);
    }
  }

  return output;
}

function scaledVerticalPages(frames, scale) {
  return Buffer.concat(frames.map((frame) => scaledFrameBuffer(frame, scale)));
}

export async function generate() {
  const base = drawBunny();
  const breath = makeBreathFrame(base);
  const blink = makeBlinkFrame(base);
  // Idle: rest → inhale → blink → inhale. Outline envelope fixed; no ear/tail wag.
  const frames = [base, breath, blink, breath];

  await mkdir(OUTPUT_DIR, { recursive: true });

  const sheetPath = resolve(OUTPUT_DIR, "bunny-idle-sheet.png");
  await sharp(horizontalSheet(frames), {
    raw: { width: SIZE * frames.length, height: SIZE, channels: 4 },
  })
    .png()
    .toFile(sheetPath);

  const gifPath = resolve(OUTPUT_DIR, "bunny-idle-preview.gif");
  const previewScale = 4;
  const previewSize = SIZE * previewScale;
  await sharp(scaledVerticalPages(frames, previewScale), {
    raw: {
      width: previewSize,
      height: previewSize * frames.length,
      channels: 4,
      pageHeight: previewSize,
    },
  })
    .gif({ delay: [480, 200, 140, 200], loop: 0 })
    .toFile(gifPath);

  console.log(`Wrote ${sheetPath}`);
  console.log(`Wrote ${gifPath}`);
  return { sheetPath, gifPath, frames };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generate();
}
