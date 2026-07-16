import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { decodePixels, PALETTE, SIZE } from "./generate-owned-shiba.mjs";

const [TRANSPARENT, OUTLINE, COAT] = PALETTE;
const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");

function cloneFrame(frame) {
  return frame.map((row) => row.map((pixel) => [...pixel]));
}

function setPixel(frame, x, y, color) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) frame[y][x] = [...color];
}

function isTransparent(pixel) {
  return pixel[3] === 0;
}

function shiftRegion(source, { xMin, xMax, yMin, yMax, dx, dy }) {
  const frame = cloneFrame(source);
  const moved = [];

  for (let y = yMin; y <= yMax; y += 1) {
    for (let x = xMin; x <= xMax; x += 1) {
      const pixel = source[y][x];
      if (!isTransparent(pixel)) moved.push({ x: x + dx, y: y + dy, pixel });
      setPixel(frame, x, y, TRANSPARENT);
    }
  }

  for (const { x, y, pixel } of moved) setPixel(frame, x, y, pixel);
  return frame;
}

function makeBreathFrame(base) {
  // Lift the upper body by one pixel while restoring the paws and baseline.
  const frame = shiftRegion(base, {
    xMin: 2,
    xMax: 59,
    yMin: 1,
    yMax: 50,
    dx: 0,
    dy: -1,
  });

  for (let y = 50; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1) frame[y][x] = [...base[y][x]];

  return frame;
}

function makeBlinkFrame(base) {
  const frame = cloneFrame(base);

  for (const x of [39, 40, 53, 54])
    for (let y = 23; y <= 26; y += 1) setPixel(frame, x, y, COAT);

  for (let x = 38; x <= 41; x += 1) setPixel(frame, x, 25, OUTLINE);
  for (let x = 52; x <= 55; x += 1) setPixel(frame, x, 25, OUTLINE);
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

async function generate() {
  const base = decodePixels();
  const breath = makeBreathFrame(base);
  const blink = makeBlinkFrame(base);
  // Keep the tail silhouette identical in every frame: idle is breath + blink only.
  const frames = [base, breath, blink, breath];

  await mkdir(OUTPUT_DIR, { recursive: true });

  const sheetPath = resolve(OUTPUT_DIR, "owned-shiba-idle-sheet.png");
  await sharp(horizontalSheet(frames), {
    raw: { width: SIZE * frames.length, height: SIZE, channels: 4 },
  }).png().toFile(sheetPath);

  const gifPath = resolve(OUTPUT_DIR, "owned-shiba-idle-preview.gif");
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
    .gif({ delay: [420, 180, 120, 180], loop: 0 })
    .toFile(gifPath);

  console.log(`Wrote ${sheetPath}`);
  console.log(`Wrote ${gifPath}`);
}

await generate();
