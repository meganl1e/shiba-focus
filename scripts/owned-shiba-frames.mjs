import { decodePixels, PALETTE as RED_PALETTE, SIZE } from "./generate-owned-shiba.mjs";

export { SIZE };

/** Base/red palette from the authorized owned artwork. */
export const COAT_PALETTES = {
  red: {
    outline: RED_PALETTE[1],
    coat: RED_PALETTE[2],
    cream: RED_PALETTE[3],
    blush: [226, 122, 108, 255],
    tongue: [210, 92, 92, 255],
    sparkle: [255, 214, 91, 255],
  },
  cream: {
    outline: [120, 92, 68, 255],
    coat: [240, 218, 180, 255],
    cream: [253, 245, 230, 255],
    blush: [220, 110, 100, 255],
    tongue: [210, 92, 92, 255],
    sparkle: [255, 214, 91, 255],
  },
  black: {
    outline: [38, 31, 27, 255],
    coat: [76, 66, 60, 255],
    cream: [240, 226, 202, 255],
    blush: [220, 100, 90, 255],
    tongue: [210, 92, 92, 255],
    sparkle: [255, 214, 91, 255],
  },
};

export const EXPRESSION_ORDER = ["idle", "focused", "happy", "celebrating", "sleepy"];

function cloneFrame(frame) {
  return frame.map((row) => row.map((pixel) => [...pixel]));
}

function setPixel(frame, x, y, color) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) frame[y][x] = [...color];
}

function fillRect(frame, x, y, width, height, color) {
  for (let py = y; py < y + height; py += 1)
    for (let px = x; px < x + width; px += 1) setPixel(frame, px, py, color);
}

function sameColor(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function recolorBase(base, palette) {
  const red = COAT_PALETTES.red;
  return base.map((row) =>
    row.map((pixel) => {
      if (sameColor(pixel, red.outline)) return [...palette.outline];
      if (sameColor(pixel, red.coat)) return [...palette.coat];
      if (sameColor(pixel, red.cream)) return [...palette.cream];
      return [...pixel];
    }),
  );
}

function clearEyes(frame, palette) {
  fillRect(frame, 39, 23, 2, 4, palette.coat);
  fillRect(frame, 53, 23, 2, 4, palette.coat);
}

function clearSmileCorners(frame, palette) {
  for (const x of [46, 47, 48, 50, 51, 52]) setPixel(frame, x, 32, palette.cream);
}

function restoreNoseStem(frame, palette) {
  fillRect(frame, 48, 28, 3, 1, palette.outline);
  setPixel(frame, 49, 29, palette.outline);
  setPixel(frame, 49, 30, palette.outline);
  setPixel(frame, 49, 31, palette.outline);
}

function drawFocused(frame, palette) {
  clearEyes(frame, palette);
  fillRect(frame, 38, 25, 4, 1, palette.outline);
  fillRect(frame, 52, 25, 4, 1, palette.outline);
  restoreNoseStem(frame, palette);
}

function drawHappy(frame, palette) {
  clearEyes(frame, palette);
  clearSmileCorners(frame, palette);
  restoreNoseStem(frame, palette);

  for (const [x, y] of [
    [37, 25], [38, 24], [39, 23], [40, 23], [41, 24], [42, 25],
    [51, 25], [52, 24], [53, 23], [54, 23], [55, 24], [56, 25],
  ]) setPixel(frame, x, y, palette.outline);

  setPixel(frame, 47, 32, palette.outline);
  setPixel(frame, 48, 32, palette.outline);
  setPixel(frame, 50, 32, palette.outline);
  setPixel(frame, 51, 32, palette.outline);
  setPixel(frame, 37, 29, palette.blush);
  setPixel(frame, 58, 29, palette.blush);
}

function drawCelebrating(frame, palette) {
  drawHappy(frame, palette);
  restoreNoseStem(frame, palette);
  setPixel(frame, 48, 32, palette.tongue);
  setPixel(frame, 49, 32, palette.tongue);
  setPixel(frame, 50, 32, palette.tongue);

  for (const [x, y] of [[58, 17], [59, 17], [58, 18], [57, 18], [8, 17], [9, 17], [8, 18], [7, 18]]) {
    setPixel(frame, x, y, palette.sparkle);
  }
}

function drawSleepy(frame, palette) {
  clearEyes(frame, palette);
  clearSmileCorners(frame, palette);
  restoreNoseStem(frame, palette);
  fillRect(frame, 38, 25, 4, 1, palette.outline);
  fillRect(frame, 52, 25, 4, 1, palette.outline);
  fillRect(frame, 47, 32, 5, 1, palette.outline);

  fillRect(frame, 57, 16, 4, 1, palette.outline);
  setPixel(frame, 59, 17, palette.outline);
  setPixel(frame, 58, 18, palette.outline);
  fillRect(frame, 57, 19, 4, 1, palette.outline);
}

/** Build the full expression set for one coat, preserving owned geometry. */
export function buildExpressionFrames(coatId = "red") {
  const palette = COAT_PALETTES[coatId];
  if (!palette) throw new Error(`Unknown coat: ${coatId}`);

  const base = recolorBase(decodePixels(), palette);
  const focused = cloneFrame(base);
  const happy = cloneFrame(base);
  const celebrating = cloneFrame(base);
  const sleepy = cloneFrame(base);

  drawFocused(focused, palette);
  drawHappy(happy, palette);
  drawCelebrating(celebrating, palette);
  drawSleepy(sleepy, palette);

  return {
    idle: base,
    focused,
    happy,
    celebrating,
    sleepy,
  };
}

export function frameBuffer(frame) {
  return Buffer.from(frame.flat(2));
}

export function horizontalSheet(frames, scale = 1) {
  const frameSize = SIZE * scale;
  const sheetWidth = frameSize * frames.length;
  const sheet = Buffer.alloc(sheetWidth * frameSize * 4);

  frames.forEach((frame, frameIndex) => {
    for (let y = 0; y < frameSize; y += 1) {
      for (let x = 0; x < frameSize; x += 1) {
        const pixel = frame[Math.floor(y / scale)][Math.floor(x / scale)];
        const target = (y * sheetWidth + frameIndex * frameSize + x) * 4;
        sheet.set(pixel, target);
      }
    }
  });

  return { data: sheet, width: sheetWidth, height: frameSize };
}
