import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { decodePixels, SIZE } from "./generate-owned-shiba.mjs";

const TRANSPARENT = [0, 0, 0, 0];
const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");

// Lower-leg regions only: the body, shoulders, tail, and face remain stable.
const LEGS = [
  { xMin: 8, xMax: 17, yMin: 56, yMax: 62 },  // rear near
  { xMin: 20, xMax: 27, yMin: 56, yMax: 60 }, // rear far
  { xMin: 30, xMax: 38, yMin: 56, yMax: 62 }, // front far
  { xMin: 41, xMax: 49, yMin: 56, yMax: 62 }, // front near
];

function cloneFrame(frame) {
  return frame.map((row) => row.map((pixel) => [...pixel]));
}

function setPixel(frame, x, y, color) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) frame[y][x] = [...color];
}

function isTransparent(pixel) {
  return pixel[3] === 0;
}

function makeStrideFrame(base, offsets) {
  const frame = cloneFrame(base);
  const movedPixels = [];

  LEGS.forEach((leg, legIndex) => {
    const dx = offsets[legIndex];
    for (let y = leg.yMin; y <= leg.yMax; y += 1) {
      for (let x = leg.xMin; x <= leg.xMax; x += 1) {
        const pixel = base[y][x];
        if (!isTransparent(pixel)) movedPixels.push({ x: x + dx, y, pixel });
        setPixel(frame, x, y, TRANSPARENT);
      }
    }
  });

  for (const { x, y, pixel } of movedPixels) setPixel(frame, x, y, pixel);
  return frame;
}

function frameBuffer(frame) {
  return Buffer.from(frame.flat(2));
}

function horizontalSheet(frames) {
  const sheetWidth = SIZE * frames.length;
  const sheet = Buffer.alloc(sheetWidth * SIZE * 4);

  frames.forEach((frame, frameIndex) => {
    const source = frameBuffer(frame);
    for (let y = 0; y < SIZE; y += 1) {
      const sourceStart = y * SIZE * 4;
      const targetStart = (y * sheetWidth + frameIndex * SIZE) * 4;
      source.copy(sheet, targetStart, sourceStart, sourceStart + SIZE * 4);
    }
  });

  return { data: sheet, width: sheetWidth, height: SIZE };
}

function scaledFrameBuffer(frame, scale) {
  const outputSize = SIZE * scale;
  const output = Buffer.alloc(outputSize * outputSize * 4);

  for (let y = 0; y < outputSize; y += 1) {
    for (let x = 0; x < outputSize; x += 1) {
      output.set(frame[Math.floor(y / scale)][Math.floor(x / scale)], (y * outputSize + x) * 4);
    }
  }

  return output;
}

async function generate() {
  const base = decodePixels();
  const strideForward = makeStrideFrame(base, [1, -1, 1, -1]);
  const strideBack = makeStrideFrame(base, [-1, 1, -1, 1]);
  const frames = [base, strideForward, base, strideBack];

  await mkdir(OUTPUT_DIR, { recursive: true });

  const sheet = horizontalSheet(frames);
  const sheetImage = sharp(sheet.data, {
    raw: { width: sheet.width, height: sheet.height, channels: 4 },
  });
  await sheetImage.png().toFile(resolve(OUTPUT_DIR, "owned-shiba-walk-sheet.png"));
  await sharp(sheet.data, {
    raw: { width: sheet.width, height: sheet.height, channels: 4 },
  })
    .resize(sheet.width * 4, sheet.height * 4, { kernel: "nearest" })
    .png()
    .toFile(resolve(OUTPUT_DIR, "owned-shiba-walk-preview.png"));

  const scale = 4;
  const previewSize = SIZE * scale;
  await sharp(Buffer.concat(frames.map((frame) => scaledFrameBuffer(frame, scale))), {
    raw: {
      width: previewSize,
      height: previewSize * frames.length,
      channels: 4,
      pageHeight: previewSize,
    },
  })
    .gif({ delay: [140, 140, 140, 140], loop: 0 })
    .toFile(resolve(OUTPUT_DIR, "owned-shiba-walk-preview.gif"));

  console.log("Wrote owned Shiba walk sheet and GIF preview");
}

await generate();
