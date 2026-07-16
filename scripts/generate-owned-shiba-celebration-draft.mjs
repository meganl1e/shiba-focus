import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  buildExpressionFrames,
  frameBuffer,
  SIZE,
} from "./owned-shiba-frames.mjs";

const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");
const PREVIEW_SCALE = 4;

const GOLD = [255, 214, 91, 255];
const PALE_GOLD = [255, 239, 174, 255];

function cloneFrame(frame) {
  return frame.map((row) => row.map((pixel) => [...pixel]));
}

function setPixel(frame, x, y, color) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) frame[y][x] = [...color];
}

function clearLegacySparkles(frame) {
  // The current celebrating expression still bakes in two tiny L-shaped
  // sparkle clusters near the ears/tail. Wipe those before drafting bigger +.
  for (const [x, y] of [
    [58, 17], [59, 17], [58, 18], [57, 18],
    [8, 17], [9, 17], [8, 18], [7, 18],
  ]) {
    setPixel(frame, x, y, [0, 0, 0, 0]);
  }
}

/** Soft chunky sparkle: filled center + short axis arms (not a thin wire cross). */
function drawStarSparkle(frame, x, y, size, color = GOLD) {
  // Soft core
  setPixel(frame, x, y, PALE_GOLD);
  setPixel(frame, x - 1, y, color);
  setPixel(frame, x + 1, y, color);
  setPixel(frame, x, y - 1, color);
  setPixel(frame, x, y + 1, color);
  setPixel(frame, x - 1, y - 1, color);
  setPixel(frame, x + 1, y - 1, color);
  setPixel(frame, x - 1, y + 1, color);
  setPixel(frame, x + 1, y + 1, color);

  // Axis points only (up / down / left / right)
  for (let d = 2; d <= size; d += 1) {
    setPixel(frame, x, y - d, color);
    setPixel(frame, x + d, y, color);
    setPixel(frame, x, y + d, color);
    setPixel(frame, x - d, y, color);
  }
}

function drawCelebrationBurst(frame, phase) {
  // Bigger chunky stars in open space. No 2×2 confetti clusters.
  if (phase % 2 === 0) {
    drawStarSparkle(frame, 8, 12, 4);
    drawStarSparkle(frame, 56, 10, 4);
    drawStarSparkle(frame, 42, 5, 3);
  } else {
    drawStarSparkle(frame, 11, 8, 3);
    drawStarSparkle(frame, 54, 15, 4);
    drawStarSparkle(frame, 47, 6, 3);
  }
}

function makeCelebrationFrames(coatId = "red") {
  const base = buildExpressionFrames(coatId).celebrating;

  return [0, 1, 2, 3].map((phase) => {
    const frame = cloneFrame(base);
    clearLegacySparkles(frame);
    drawCelebrationBurst(frame, phase);
    return frame;
  });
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

function horizontalSheet(frames, scale = 1) {
  const frameSize = SIZE * scale;
  const sheetWidth = frameSize * frames.length;
  const sheet = Buffer.alloc(sheetWidth * frameSize * 4);

  frames.forEach((frame, frameIndex) => {
    const source = scale === 1 ? frameBuffer(frame) : scaledFrameBuffer(frame, scale);
    for (let y = 0; y < frameSize; y += 1) {
      const sourceStart = y * frameSize * 4;
      const targetStart = (y * sheetWidth + frameIndex * frameSize) * 4;
      source.copy(sheet, targetStart, sourceStart, sourceStart + frameSize * 4);
    }
  });

  return { data: sheet, width: sheetWidth, height: frameSize };
}

function scaledVerticalPages(frames, scale) {
  return Buffer.concat(frames.map((frame) => scaledFrameBuffer(frame, scale)));
}

async function writePng(path, frame) {
  await sharp(frameBuffer(frame), {
    raw: { width: SIZE, height: SIZE, channels: 4 },
  }).png().toFile(path);
}

async function writeSheet(path, frames, scale = 1) {
  const sheet = horizontalSheet(frames, scale);
  await sharp(sheet.data, {
    raw: { width: sheet.width, height: sheet.height, channels: 4 },
  }).png().toFile(path);
}

async function writeGif(path, frames) {
  const previewSize = SIZE * PREVIEW_SCALE;
  await sharp(scaledVerticalPages(frames, PREVIEW_SCALE), {
    raw: {
      width: previewSize,
      height: previewSize * frames.length,
      channels: 4,
      pageHeight: previewSize,
    },
  })
    .gif({ delay: [140, 140, 140, 140], loop: 0 })
    .toFile(path);
}

async function generate() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const frames = makeCelebrationFrames("red");

  await writePng(resolve(OUTPUT_DIR, "owned-shiba-celebration-sparkle-draft.png"), frames[0]);
  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-celebration-sparkle-draft-sheet.png"), frames);
  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-celebration-sparkle-draft-preview.png"), frames, PREVIEW_SCALE);
  await writeGif(resolve(OUTPUT_DIR, "owned-shiba-celebration-sparkle-draft.gif"), frames);

  console.log("Wrote celebration sparkle draft PNG, sheet, preview, and GIF");
}

await generate();
