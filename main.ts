// FIRST NOTE: Badge Presentation Sprint — procedural badge presentation render.
// Original procedural render (Node 22 stdlib only, no network, no clock, no
// randomness). Writes one 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR/entry.png
// (fallback /output/entry.png). PNG encoder is hand-written (node:zlib
// deflate + own CRC32). This is NOT a screenshot of a real profile page:
// no Soundcheck / Binance Agent ID account exists for this entry; the badge,
// name, Pass number and 8-note melody are presented as an original render.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER = [246, 241, 230];
const CARD = [255, 253, 246];
const NAVY = [20, 33, 61];
const NAVY2 = [27, 47, 82];
const GOLD = [201, 162, 39];
const GOLD_LT = [227, 197, 101];
const WHITE = [255, 255, 255];
const INK = [26, 26, 26];
const CREAM = [250, 246, 235];

// ---- pixel buffer (RGB) ----
const px = new Uint8Array(W * H * 3);
function fill(c) {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
function setPix(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x, y, w, h, c) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPix(xx, yy, c);
  }
}
function hline(x0, x1, y, c, t) {
  for (let yy = y; yy < y + t; yy++)
    for (let xx = x0; xx <= x1; xx++) setPix(xx, yy, c);
}
function vline(x, y0, y1, c, t) {
  for (let xx = x; xx < x + t; xx++)
    for (let yy = y0; yy <= y1; yy++) setPix(xx, yy, c);
}
function line(x0, y0, x1, y1, c, t) {
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + (dx * i) / n);
    const y = Math.round(y0 + (dy * i) / n);
    for (let a = 0; a < t; a++)
      for (let b = 0; b < t; b++) setPix(x + a, y + b, c);
  }
}
function disc(cx, cy, r, c) {
  for (let y = cy - r; y <= cy + r; y++) {
    const dy = y - cy;
    const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    for (let x = cx - hw; x <= cx + hw; x++) setPix(x, y, c);
  }
}
function ring(cx, cy, r, t, c) {
  for (let a = 0; a < 360 * 2; a++) {
    const th = (a * Math.PI) / 360;
    for (let rr = r - t; rr <= r; rr++) {
      setPix(Math.round(cx + rr * Math.cos(th)), Math.round(cy + rr * Math.sin(th)), c);
    }
  }
}
function ellipse(cx, cy, rx, ry, c) {
  for (let y = cy - ry; y <= cy + ry; y++) {
    const dy = (y - cy) / ry;
    const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
    for (let x = cx - hw; x <= cx + hw; x++) setPix(x, y, c);
  }
}
// filled triangle
function tri(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const cc = 1 - a - b;
      if (a >= 0 && b >= 0 && cc >= 0) setPix(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font (rows as 5-bit values, MSB = left column) ----
const FONT = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  "A": [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  "B": [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  "C": [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  "D": [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  "E": [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  "F": [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  "G": [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  "H": [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  "I": [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "J": [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  "K": [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  "L": [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  "M": [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  "N": [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  "O": [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  "P": [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  "Q": [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  "R": [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  "S": [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  "T": [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  "U": [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  "V": [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  "W": [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  "X": [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  "Y": [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  "Z": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  "\u2022": [0, 0, 0x0e, 0x0e, 0, 0, 0],
  "\u2605": [0x04, 0x0e, 0x1f, 0x0e, 0x0a, 0, 0],
  "\u2116": [0x19, 0x15, 0x15, 0x11, 0x11, 0x0e, 0x0a],
};
function textWidth(s, sc) { return s.length * 6 * sc - sc; }
function drawText(s, x, y, sc, c) {
  for (let ci = 0; ci < s.length; ci++) {
    const g = FONT[s[ci]] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if ((g[r] >> (4 - col)) & 1) {
          rect(x + ci * 6 * sc + col * sc, y + r * sc, sc, sc, c);
        }
      }
    }
  }
}
function drawTextCenter(s, cx, y, sc, c) {
  drawText(s, cx - Math.floor(textWidth(s, sc) / 2), y, sc, c);
}

// ---- CRC32 ----
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ================= layout =================
fill(PAPER);
// outer gold frame + thin navy inner line
rect(0, 0, W, 10, GOLD); rect(0, H - 10, W, 10, GOLD);
rect(0, 0, 10, H, GOLD); rect(W - 10, 0, 10, H, GOLD);
rect(14, 14, W - 28, 3, NAVY); rect(14, H - 17, W - 28, 3, NAVY);
rect(14, 14, 3, H - 28, NAVY); rect(W - 17, 14, 3, H - 28, NAVY);

// ---- header band: DETAIL PASSPORT ----
rect(18, 18, W - 36, 98, NAVY);
drawTextCenter("DETAIL PASSPORT", 512, 32, 6, WHITE);
drawTextCenter("SYMPHONY PRELUDE \u2022 SOUNDCHECK", 512, 80, 3, GOLD_LT);

// ---- central FIRST NOTE stamp ----
const CX = 512, CY = 338;
disc(CX, CY, 200, GOLD);          // outer gold seal
disc(CX, CY, 188, NAVY);          // navy face
ring(CX, CY, 168, 3, GOLD_LT);    // thin inner gold ring
ring(CX, CY, 150, 2, GOLD);
// big eighth-note glyph (white) above the words
ellipse(494, 288, 17, 12, WHITE);
rect(508, 210, 6, 80, WHITE);
tri(514, 212, 514, 252, 548, 236, WHITE);
tri(514, 228, 514, 262, 544, 250, WHITE);
drawTextCenter("FIRST", CX, 306, 8, WHITE);
drawTextCenter("NOTE", CX, 368, 8, GOLD_LT);
hline(CX - 110, CX + 110, 440, GOLD, 3);
drawTextCenter("\u2605 SOUNDCHECK \u2605", CX, 454, 3, WHITE);

// ---- details card ----
rect(40, 566, W - 80, 380, CARD);
rect(40, 566, W - 80, 4, NAVY); rect(40, 942, W - 80, 4, NAVY);
rect(40, 566, 4, 380, NAVY); rect(980, 566, 4, 380, NAVY);

// NAME row — thin gold annotation arrow points at the name
rect(64, 590, 118, 34, GOLD);
drawTextCenter("NAME", 123, 598, 3, NAVY);
line(190, 607, 300, 607, GOLD, 3);
tri(300, 599, 300, 615, 316, 607, GOLD);
drawTextCenter("FLAVADECLAIRE", 600, 590, 7, NAVY);
hline(64, 960, 660, NAVY, 3);

// PASS row — thin gold annotation arrow points at the Pass number
rect(64, 686, 118, 34, GOLD);
drawTextCenter("PASS", 123, 694, 3, NAVY);
line(190, 703, 300, 703, GOLD, 3);
tri(300, 695, 300, 711, 316, 703, GOLD);
drawTextCenter("PASS \u2116 0737", 600, 686, 7, NAVY);
hline(64, 960, 756, NAVY, 3);

// MELODY row: staff + 8 notes C E G A G E D C
rect(64, 782, 118, 34, GOLD);
drawTextCenter("MELODY", 123, 790, 3, NAVY);
line(190, 799, 228, 799, GOLD, 3);
tri(228, 791, 228, 807, 242, 799, GOLD);
const staffX0 = 240, staffX1 = 960;
const staffY = [792, 803, 814, 825, 836];
for (const y of staffY) hline(staffX0, staffX1, y, INK, 2);
const notes = ["C", "E", "G", "A", "G", "E", "D", "C"];
const steps = { C: -2, D: -1, E: 0, F: 1, G: 2, A: 3, B: 4 };
for (let i = 0; i < 8; i++) {
  const nx = 280 + i * 91;
  const ny = Math.round(836 - steps[notes[i]] * 5.5);
  if (notes[i] === "C") hline(nx - 20, nx + 20, ny, INK, 2); // ledger line
  ellipse(nx, ny, 13, 9, NAVY);
  rect(nx + 10, ny - 34, 4, 34, NAVY); // stem up
  tri(nx + 14, ny - 34, nx + 14, ny - 12, nx + 34, ny - 20, NAVY); // flag
  drawTextCenter(notes[i], nx, 862, 3, NAVY);
}
drawTextCenter("MELODY: C - E - G - A - G - E - D - C", 600, 900, 2, INK);

// ---- footer band: judge line + honesty note ----
rect(18, 962, W - 36, 44, NAVY);
drawTextCenter("FIRST NOTE BADGE - NAME, PASS NUMBER AND 8-NOTE MELODY SHOWN.", 512, 972, 2, WHITE);
drawTextCenter("PROCEDURAL PRESENTATION RENDER - NOT A PROFILE SCREENSHOT", 512, 994, 2, GOLD_LT);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePNG());
