import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import {
  buildExpressionFrames,
  EXPRESSION_ORDER,
  frameBuffer,
  horizontalSheet,
  SIZE,
} from "./owned-shiba-frames.mjs";

const OUTPUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments");

async function writeSheet(path, frames, scale = 1) {
  const sheet = horizontalSheet(frames, scale);
  await sharp(sheet.data, {
    raw: { width: sheet.width, height: sheet.height, channels: 4 },
  }).png().toFile(path);
}

async function generate() {
  const byName = buildExpressionFrames("red");
  const frames = EXPRESSION_ORDER.map((name) => byName[name]);
  await mkdir(OUTPUT_DIR, { recursive: true });

  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-expression-sheet.png"), frames);
  await writeSheet(resolve(OUTPUT_DIR, "owned-shiba-expression-preview.png"), frames, 4);

  await Promise.all(EXPRESSION_ORDER.map((name) =>
    sharp(frameBuffer(byName[name]), {
      raw: { width: SIZE, height: SIZE, channels: 4 },
    }).png().toFile(resolve(OUTPUT_DIR, `owned-shiba-expression-${name}.png`)),
  ));

  console.log("Wrote owned Shiba expression sheet and previews");
}

await generate();
