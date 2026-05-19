/**
 * Generates the game's three sprites as original 32x32 RGBA PNGs:
 * player.png, coin.png, spike.png.
 *
 * Pure Node — no dependencies. Shapes are drawn into a 4x supersampled
 * RGBA buffer (premultiplied alpha) and box-downsampled for smooth
 * edges, then encoded as PNG by hand (IHDR/IDAT/IEND + CRC32, IDAT
 * deflated with the built-in zlib).
 *
 * These assets are 100% original to this repo and released under the
 * same Creative Commons licence as the project (see /LICENSE). Run with:
 *
 *   node tools/gen-sprites.mjs
 *
 * It overwrites src/public/assets/{player,coin,spike}.png in place.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT  = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "public", "assets");
const SIZE = 32;
const SS   = 4;                 // supersample factor
const DIM  = SIZE * SS;         // hi-res working resolution

// --- tiny software rasteriser (premultiplied-alpha float buffer) ----------

function makeBuf() {
  // [r,g,b,a] per pixel, 0..1, premultiplied (rgb already * a)
  return new Float64Array(DIM * DIM * 4);
}

function over(buf, x, y, [r, g, b, a]) {
  if (x < 0 || y < 0 || x >= DIM || y >= DIM || a <= 0) return;
  const i = (y * DIM + x) * 4;
  const inv = 1 - a;
  buf[i]     = r * a + buf[i]     * inv;
  buf[i + 1] = g * a + buf[i + 1] * inv;
  buf[i + 2] = b * a + buf[i + 2] * inv;
  buf[i + 3] = a     + buf[i + 3] * inv;
}

const rgb = (r, g, b, a = 1) => [r / 255, g / 255, b / 255, a];

function disc(buf, cx, cy, rad, colour) {
  const c = [...colour];
  for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) {
    for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= rad) over(buf, x, y, c);
    }
  }
}

// Filled triangle via half-plane sign tests.
function tri(buf, p0, p1, p2, colour) {
  const c = [...colour];
  const minX = Math.floor(Math.min(p0[0], p1[0], p2[0]));
  const maxX = Math.ceil (Math.max(p0[0], p1[0], p2[0]));
  const minY = Math.floor(Math.min(p0[1], p1[1], p2[1]));
  const maxY = Math.ceil (Math.max(p0[1], p1[1], p2[1]));
  const edge = (a, b, px, py) =>
    (px - a[0]) * (b[1] - a[1]) - (py - a[1]) * (b[0] - a[0]);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = edge(p1, p2, px, py);
      const w1 = edge(p2, p0, px, py);
      const w2 = edge(p0, p1, px, py);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) ||
          (w0 <= 0 && w1 <= 0 && w2 <= 0)) over(buf, x, y, c);
    }
  }
}

// Box-downsample the SS buffer to a 32x32 straight-alpha RGBA byte array.
function resolve(buf) {
  const out = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * DIM + (x * SS + sx)) * 4;
          r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; a += buf[i + 3];
        }
      }
      const n = SS * SS;
      r /= n; g /= n; b /= n; a /= n;
      const o = (y * SIZE + x) * 4;
      // un-premultiply back to straight alpha for the PNG
      const ua = a > 0 ? 1 / a : 0;
      out[o]     = Math.round(Math.min(255, r * ua * 255));
      out[o + 1] = Math.round(Math.min(255, g * ua * 255));
      out[o + 2] = Math.round(Math.min(255, b * ua * 255));
      out[o + 3] = Math.round(Math.min(255, a * 255));
    }
  }
  return out;
}

// --- minimal PNG encoder --------------------------------------------------

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = t[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // colour type: RGBA
  // 10,11,12 = compression/filter/interlace = 0
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
  for (let y = 0; y < SIZE; y++) {
    raw[y * (SIZE * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- the three sprites ----------------------------------------------------
// Palette echoes src/js/constants.js COLOURS (accent #ffb84d etc.).

function player() {
  const b = makeBuf();
  const C = (...a) => a.map((v) => v * SS); // grid coords -> hi-res
  // body: orange blob with a darker rim
  disc(b, ...C(16, 17), 14 * SS, rgb(180, 110, 30));
  disc(b, ...C(16, 17), 12.6 * SS, rgb(245, 162, 60));
  // soft top highlight
  disc(b, ...C(13, 12), 4.5 * SS, rgb(255, 205, 130, 0.5));
  // eyes
  for (const ex of [11.8, 20.2]) {
    disc(b, ...C(ex, 14), 3.2 * SS, rgb(255, 255, 255));
    disc(b, ...C(ex + 0.4, 14.4), 1.7 * SS, rgb(28, 30, 40));
  }
  return resolve(b);
}

function coin() {
  const b = makeBuf();
  const C = (...a) => a.map((v) => v * SS);
  disc(b, ...C(16, 16), 14 * SS, rgb(200, 134, 31));   // edge
  disc(b, ...C(16, 16), 12.2 * SS, rgb(255, 206, 58)); // face
  disc(b, ...C(16, 16), 8.4 * SS, rgb(200, 134, 31));  // inner ring
  disc(b, ...C(16, 16), 6.8 * SS, rgb(255, 222, 110));
  disc(b, ...C(12, 11.5), 2.6 * SS, rgb(255, 244, 200, 0.85)); // shine
  return resolve(b);
}

function spike() {
  const b = makeBuf();
  const P = (x, y) => [x * SS, y * SS];
  // full spike (slate), then a lighter left face for a lit edge
  tri(b, P(16, 2.5), P(3, 29), P(29, 29), rgb(82, 90, 108));
  tri(b, P(16, 2.5), P(3, 29), P(16, 29), rgb(139, 147, 166));
  tri(b, P(3, 27.5), P(29, 27.5), P(29, 29), rgb(48, 53, 64)); // dark base
  tri(b, P(3, 27.5), P(29, 29), P(3, 29), rgb(48, 53, 64));
  return resolve(b);
}

for (const [name, fn] of [["player", player], ["coin", coin], ["spike", spike]]) {
  const file = join(OUT, `${name}.png`);
  writeFileSync(file, encodePNG(fn()));
  console.log(`wrote ${file}`);
}
