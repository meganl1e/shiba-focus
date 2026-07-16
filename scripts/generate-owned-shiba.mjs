import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SIZE = 64;
const SCALE = 1;

// Exact pixels from the user's original artwork, reproduced with permission.
// Palette order: transparent, outline, coat, cream.
export const PALETTE = [
  [0, 0, 0, 0],
  [139, 62, 32, 255],
  [234, 166, 95, 255],
  [243, 227, 192, 255],
];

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
];

export function decodePixels() {
  return ROWS.map((row) =>
    row.split(" ").flatMap((run) => {
      const [paletteIndex, length] = run.split(":").map(Number);
      return Array.from({ length }, () => PALETTE[paletteIndex]);
    }),
  );
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, checksum]);
}

export function writePng(path, pixels = decodePixels(), scale = SCALE) {
  const outputSize = SIZE * scale;
  const raw = Buffer.alloc((outputSize * 4 + 1) * outputSize);
  let offset = 0;

  for (let y = 0; y < outputSize; y += 1) {
    raw[offset] = 0; // PNG "none" filter
    offset += 1;
    for (let x = 0; x < outputSize; x += 1) {
      const color = pixels[Math.floor(y / scale)][Math.floor(x / scale)];
      raw.set(color, offset);
      offset += 4;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(outputSize, 0);
  header.writeUInt32BE(outputSize, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);

  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), "../art-experiments/original-shiba-review.png");
  writePng(output);
  console.log(`Wrote ${output}`);
}
