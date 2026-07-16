import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  buildExpressionFrames,
  COAT_PALETTES,
  EXPRESSION_ORDER,
  frameBuffer,
  horizontalSheet,
  SIZE,
} from "./owned-shiba-frames.mjs";

const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");
const COAT_ORDER = ["red", "cream", "black"];

async function writeSheet(path, frames, scale = 1) {
  const sheet = horizontalSheet(frames, scale);
  await sharp(sheet.data, {
    raw: { width: sheet.width, height: sheet.height, channels: 4 },
  }).png().toFile(path);
}

async function generate() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  const byCoat = Object.fromEntries(
    COAT_ORDER.map((coat) => [coat, buildExpressionFrames(coat)]),
  );

  // Idle comparison across coats.
  const idleRow = COAT_ORDER.map((coat) => byCoat[coat].idle);
  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-coat-idle-sheet.png"), idleRow);
  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-coat-idle-preview.png"), idleRow, 4);

  // Full expression sheets per coat.
  for (const coat of COAT_ORDER) {
    const frames = EXPRESSION_ORDER.map((name) => byCoat[coat][name]);
    await writeSheet(resolve(OUTPUT_DIR, `owned-shiba-coat-${coat}-expressions.png`), frames);
    await writeSheet(resolve(OUTPUT_DIR, `owned-shiba-coat-${coat}-expressions-preview.png`), frames, 4);
    await Promise.all(EXPRESSION_ORDER.map((name) =>
      sharp(frameBuffer(byCoat[coat][name]), {
        raw: { width: SIZE, height: SIZE, channels: 4 },
      }).png().toFile(resolve(OUTPUT_DIR, `owned-shiba-coat-${coat}-${name}.png`)),
    ));
  }

  // Compact grid: rows = coats, columns = expressions.
  const gridFrames = COAT_ORDER.flatMap((coat) =>
    EXPRESSION_ORDER.map((name) => byCoat[coat][name]),
  );
  const cols = EXPRESSION_ORDER.length;
  const rows = COAT_ORDER.length;
  const scale = 3;
  const cell = SIZE * scale;
  const grid = Buffer.alloc(cols * cell * rows * cell * 4);
  gridFrames.forEach((frame, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        const pixel = frame[Math.floor(y / scale)][Math.floor(x / scale)];
        const target = ((row * cell + y) * (cols * cell) + col * cell + x) * 4;
        grid.set(pixel, target);
      }
    }
  });
  await sharp(grid, {
    raw: { width: cols * cell, height: rows * cell, channels: 4 },
  }).png().toFile(resolve(OUTPUT_DIR, "owned-shiba-coat-expression-grid.png"));

  console.log("Wrote coat variants:");
  console.log(`  coats: ${COAT_ORDER.join(", ")}`);
  console.log(`  palettes encoded: ${Object.keys(COAT_PALETTES).join(", ")}`);
}

await generate();
