// THE WORLD TODAY — Sunday 6 December 2026, one page.
// A single newspaper-style front page summing up the world news of
// Sunday 6 December 2026 (UTC). All news content is embedded below;
// the program makes no network calls and reads no files outside the repo.
// Pure TypeScript + Node stdlib (node:fs, node:zlib, node:path) only.
// Renders its own stroke font and its own PNG encoder.
// Deterministic: identical bytes on every run.
// Output: /output/entry.png (override with argv[2] or OUTPUT_DIR).

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [20, 20, 20];
const GRAY: RGB = [90, 86, 76];
const RED: RGB = [163, 22, 33];
const BLUE: RGB = [29, 78, 137];
const OCHRE: RGB = [176, 118, 28];
const SKY: RGB = [168, 196, 214];
const SAND: RGB = [214, 186, 138];
const GREEN: RGB = [46, 110, 66];

type RGB = [number, number, number];

// ---------------------------------------------------------------- canvas
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function setPix(x: number, y: number, c: RGB): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const o = (iy * W + ix) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const o = (yy * W + xx) * 3;
      px[o] = c[0];
      px[o + 1] = c[1];
      px[o + 2] = c[2];
    }
  }
}
function strokeRect(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}
// Thick line via square stamps along the segment.
function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB, t: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len * 2));
  const r = Math.max(1, Math.floor(t / 2));
  for (let i = 0; i <= steps; i++) {
    const x = x0 + (dx * i) / steps;
    const y = y0 + (dy * i) / steps;
    fillRect(Math.round(x) - r, Math.round(y) - r, r * 2 + 1, r * 2 + 1, c);
  }
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPix(x, y, c);
    }
  }
}
function fillTriangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: RGB): void {
  const minY = Math.floor(Math.min(ay, by, cy));
  const maxY = Math.ceil(Math.max(ay, by, cy));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [
      [ax, ay, bx, by],
      [bx, by, cx, cy],
      [cx, cy, ax, ay],
    ];
    for (const [x0, y0, x1, y1] of edges) {
      if ((y0 <= y && y < y1) || (y1 <= y && y < y0)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs);
      const b = Math.max(...xs);
      for (let x = Math.floor(a); x <= Math.ceil(b); x++) setPix(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- stroke font
// Glyph = polylines in a 7-wide, 12-tall box; cap top y=0, baseline y=10,
// descender bottom y=12. Format: "x,y x,y|..." per glyph.
type Pt = [number, number];
function G(s: string): Pt[][] {
  return s.split("|").map((pl) =>
    pl
      .trim()
      .split(/\s+/)
      .map((p) => {
        const [x, y] = p.split(",").map(Number);
        return [x, y] as Pt;
      }),
  );
}
const FONT: Record<string, string> = {
  A: "0,10 3,0 6,10|1.6,6.5 4.4,6.5",
  B: "0,0 0,10|0,0 4,0 5.5,1.5 5.5,3.5 4,5 0,5|4,5 5.5,6.5 5.5,8.5 4,10 0,10",
  C: "5.5,2 4,0 1.5,0 0,2 0,8 1.5,10 4,10 5.5,8",
  D: "0,0 0,10|0,0 4,0 6,2 6,8 4,10 0,10",
  E: "0,0 0,10|0,0 5,0|0,5 4,5|0,10 5,10",
  F: "0,0 0,10|0,0 5,0|0,5 4,5",
  G: "5.5,2 4,0 1.5,0 0,2 0,8 1.5,10 4,10 6,8 6,5 3.5,5",
  H: "0,0 0,10|6,0 6,10|0,5 6,5",
  I: "3,0 3,10|1,0 5,0|1,10 5,10",
  J: "5,0 5,8 3.5,10 1.5,10 0.5,8.5",
  K: "0,0 0,10|5.5,0 0,5|1.5,6 5.5,10",
  L: "0,0 0,10|0,10 5.5,10",
  M: "0,10 0,0 3,6 6,0 6,10",
  N: "0,10 0,0 6,10 6,0",
  O: "1,1 3,0 5,1 6,3 6,7 5,9 3,10 1,9 0,7 0,3 1,1",
  P: "0,0 0,10|0,0 4,0 5.5,1.5 5.5,3.5 4,5 0,5",
  Q: "1,1 3,0 5,1 6,3 6,7 5,9 3,10 1,9 0,7 0,3 1,1|4,7 6,10",
  R: "0,0 0,10|0,0 4,0 5.5,1.5 5.5,3.5 4,5 0,5|2,5 5.5,10",
  S: "5.5,2 4,0 2,0 0.5,1.5 0.5,3.5 2,5 4,5 5.5,6.5 5.5,8.5 4,10 2,10 0.5,8",
  T: "0,0 6,0|3,0 3,10",
  U: "0,0 0,8 1,10 3,10 5,10 6,8 6,0",
  V: "0,0 3,10 6,0",
  W: "0,0 1.5,10 3,5 4.5,10 6,0",
  X: "0,0 6,10|6,0 0,10",
  Y: "0,0 3,5 6,0|3,5 3,10",
  Z: "0,0 6,0 0,10 6,10",
  "0": "1,1 3,0 5,1 6,3 6,7 5,9 3,10 1,9 0,7 0,3 1,1",
  "1": "1.5,2 3,0 3,10|1,10 5,10",
  "2": "0.5,2 1.5,0.5 4,0.5 5.5,2 5.5,4 0,10 6,10",
  "3": "0.5,1 2,0 4,0 5.5,1.5 5.5,3.5 4,5 1,5|4,5 5.5,6.5 5.5,8.5 4,10 2,10 0.5,9",
  "4": "4.5,0 0,7 5.5,7|4.5,0 4.5,10",
  "5": "5.5,0 0.5,0 0.5,4.5 4,4.5 5.5,6 5.5,8.5 4,10 1.5,10 0.5,9",
  "6": "5.5,1 4,0 2,0 0.5,1.5 0,4 0,8 1,10 3,10 5,9 6,7 5,5 3,4.5 1,5",
  "7": "0,0 6,0 3,10",
  "8": "1,0.5 3,0 5,0.5 6,2 5,4.5 3,5 1,4.5 0,2 1,0.5|1,5.5 3,5 5,5.5 6,7.5 5,9.5 3,10 1,9.5 0,7.5 1,5.5",
  "9": "0.5,9 2,10 4,10 5.5,8.5 6,6 6,2 5,0 3,0 1,1 0,3 1,5 3,5.5 5,5",
  ".": "3,9.5 3,10",
  ",": "3,9 2.5,11",
  ":": "3,3 3,4|3,8 3,9",
  ";": "3,3 3,4|3,8 2.5,11",
  "'": "3,0 2.5,2.5",
  '"': "2,0 1.5,2.5|4.5,0 4,2.5",
  "!": "3,0 3,7|3,9.5 3,10",
  "?": "1,2 2,0 4,0 5,1.5 5,3 3.5,5 3,6.5|3,9.5 3,10",
  "-": "0.5,5.5 5.5,5.5",
  "(": "4,0 2,2.5 2,7.5 4,10",
  ")": "2,0 4,2.5 4,7.5 2,10",
  "/": "5,0 1,10",
  "%": "5.5,0 0.5,10|0.5,1 1.5,1 1.5,2.5 0.5,2.5|4.5,7.5 5.5,7.5 5.5,9 4.5,9",
  "•": "2,4 4,4 4,6 2,6",
};
const NARROW = new Set(["i", "l", "I", "1", ".", ",", ":", ";", "!", "'", "(", ")", "-", "•"]);
const WIDE = new Set(["m", "w", "M", "W"]);
function glyphPolylines(ch: string): Pt[][] {
  const direct = FONT[ch];
  if (direct) return G(direct);
  const up = ch.toUpperCase();
  const base = FONT[up];
  if (base && ch >= "a" && ch <= "z") {
    // Lowercase = uppercase scaled to x-height (y 3..10).
    return G(base).map((pl) => pl.map(([x, y]) => [x, 3 + 0.7 * y] as Pt));
  }
  return [];
}
function charAdvance(ch: string, scale: number): number {
  if (ch === " ") return 3.6 * scale;
  if (NARROW.has(ch)) return 3.8 * scale;
  if (WIDE.has(ch)) return 8.2 * scale;
  return 7 * scale;
}
function textWidth(s: string, scale: number): number {
  let w = 0;
  for (const ch of s) w += charAdvance(ch, scale);
  return w;
}
function drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const t = Math.max(1, Math.round(scale * 1.05));
  for (const pl of glyphPolylines(ch)) {
    for (let i = 0; i + 1 < pl.length; i++) {
      drawLine(
        x + pl[i][0] * scale,
        y + pl[i][1] * scale,
        x + pl[i + 1][0] * scale,
        y + pl[i + 1][1] * scale,
        c,
        t,
      );
    }
  }
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): number {
  let cx = x;
  for (const ch of s) {
    if (ch !== " ") drawGlyph(ch, cx, y, scale, c);
    cx += charAdvance(ch, scale);
  }
  return cx;
}
function drawTextCentered(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(cx - textWidth(s, scale) / 2, y, s, scale, c);
}
function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxW || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawPara(x: number, y: number, s: string, scale: number, maxW: number, c: RGB, maxLines = 99): number {
  const lines = wrapText(s, maxW, scale).slice(0, maxLines);
  const lh = 13.5 * scale;
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, scale, c));
  return y + lines.length * lh;
}
function lineH(scale: number): number {
  return 13.5 * scale;
}

// ---------------------------------------------------------------- PNG encoder
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- illustrations
function sceneMine(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillCircle(x + w * 0.82, y + h * 0.22, h * 0.14, [240, 200, 90]);
  fillTriangle(x, y + h, x + w * 0.3, y + h * 0.25, x + w * 0.6, y + h, [120, 96, 70]);
  fillTriangle(x + w * 0.4, y + h, x + w * 0.7, y + h * 0.35, x + w, y + h, [96, 76, 56]);
  fillRect(x, y + h * 0.78, w, h * 0.22, SAND);
  // mine headframe
  const hx = x + w * 0.18;
  drawLine(hx, y + h * 0.8, hx + 6, y + h * 0.42, INK, 3);
  drawLine(hx + 34, y + h * 0.8, hx + 28, y + h * 0.42, INK, 3);
  drawLine(hx, y + h * 0.42, hx + 34, y + h * 0.42, INK, 3);
  drawLine(hx + 8, y + h * 0.6, hx + 26, y + h * 0.6, INK, 2);
  fillRect(hx - 4, y + h * 0.36, 42, 8, RED);
  // truck
  const tx = x + w * 0.55;
  const ty = y + h * 0.82;
  fillRect(tx, ty - 16, 46, 16, OCHRE);
  fillRect(tx + 46, ty - 12, 16, 12, BLUE);
  fillCircle(tx + 12, ty, 6, INK);
  fillCircle(tx + 36, ty, 6, INK);
  fillCircle(tx + 54, ty, 6, INK);
  strokeRect(x, y, w, h, INK, 2);
}
function sceneWhiteHouse(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillRect(x, y + h * 0.7, w, h * 0.3, GREEN);
  // flag pole + flag
  drawLine(x + w * 0.5, y + h * 0.08, x + w * 0.5, y + h * 0.34, INK, 2);
  fillRect(x + w * 0.5, y + h * 0.08, w * 0.16, h * 0.1, RED);
  fillRect(x + w * 0.5, y + h * 0.13, w * 0.16, h * 0.05, PAPER);
  // building
  fillRect(x + w * 0.12, y + h * 0.42, w * 0.76, h * 0.3, PAPER);
  fillTriangle(x + w * 0.08, y + h * 0.42, x + w * 0.5, y + h * 0.26, x + w * 0.92, y + h * 0.42, [200, 190, 170]);
  fillCircle(x + w * 0.5, y + h * 0.34, w * 0.07, PAPER);
  for (let i = 0; i < 5; i++) {
    fillRect(x + w * (0.18 + i * 0.14), y + h * 0.46, w * 0.045, h * 0.26, [210, 200, 180]);
  }
  strokeRect(x, y, w, h, INK, 2);
}
function sceneChart(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, PAPER);
  drawLine(x + 8, y + 8, x + 8, y + h - 10, INK, 2);
  drawLine(x + 8, y + h - 10, x + w - 6, y + h - 10, INK, 2);
  const bars = [0.85, 0.78, 0.8, 0.66, 0.58, 0.5];
  const bw = (w - 24) / bars.length;
  bars.forEach((v, i) => {
    const bh = v * (h - 26);
    fillRect(x + 14 + i * bw, y + h - 10 - bh, bw - 5, bh, i >= 3 ? RED : BLUE);
  });
  drawLine(x + 14, y + h * 0.3, x + w - 10, y + h * 0.62, RED, 3);
  fillTriangle(x + w - 10, y + h * 0.62, x + w - 22, y + h * 0.56, x + w - 20, y + h * 0.72, RED);
  strokeRect(x, y, w, h, INK, 2);
}
function sceneTunnel(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [70, 66, 60]);
  // arch opening: dark semicircle sitting on the road line
  const cx = x + w * 0.5;
  const cy = y + h * 0.86;
  const r = w * 0.17;
  for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy); yy++) {
    for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
      if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r) setPix(xx, yy, [20, 18, 16]);
    }
  }
  // road
  fillRect(x, y + h * 0.86, w, h * 0.14, [110, 106, 98]);
  // flame
  fillTriangle(cx, y + h * 0.22, cx - w * 0.07, y + h * 0.52, cx + w * 0.07, y + h * 0.52, [240, 120, 20]);
  fillTriangle(cx, y + h * 0.36, cx - w * 0.04, y + h * 0.54, cx + w * 0.04, y + h * 0.54, [250, 200, 40]);
  // warning sign
  fillRect(x + w * 0.06, y + h * 0.12, w * 0.12, h * 0.2, [250, 200, 40]);
  strokeRect(x, y, w, h, INK, 2);
}
function sceneGaza(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillCircle(x + w * 0.85, y + h * 0.2, h * 0.13, [240, 200, 90]);
  fillRect(x, y + h * 0.72, w, h * 0.28, SAND);
  // tents
  for (let i = 0; i < 3; i++) {
    const tx = x + w * (0.12 + i * 0.28);
    fillTriangle(tx, y + h * 0.74, tx + w * 0.11, y + h * 0.48, tx + w * 0.22, y + h * 0.74, PAPER);
    drawLine(tx + w * 0.11, y + h * 0.48, tx + w * 0.11, y + h * 0.38, INK, 2);
    fillRect(tx + w * 0.11, y + h * 0.38, w * 0.08, h * 0.05, BLUE);
  }
  // flag
  drawLine(x + w * 0.86, y + h * 0.72, x + w * 0.86, y + h * 0.4, INK, 2);
  fillRect(x + w * 0.86, y + h * 0.4, w * 0.1, h * 0.07, BLUE);
  strokeRect(x, y, w, h, INK, 2);
}
function sceneCourt(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillRect(x, y + h * 0.72, w, h * 0.28, [150, 145, 130]);
  fillTriangle(x + w * 0.1, y + h * 0.4, x + w * 0.5, y + h * 0.2, x + w * 0.9, y + h * 0.4, [210, 200, 180]);
  fillRect(x + w * 0.12, y + h * 0.4, w * 0.76, h * 0.08, [210, 200, 180]);
  for (let i = 0; i < 4; i++) {
    fillRect(x + w * (0.18 + i * 0.18), y + h * 0.48, w * 0.06, h * 0.26, PAPER);
  }
  fillRect(x + w * 0.42, y + h * 0.58, w * 0.16, h * 0.16, INK);
  strokeRect(x, y, w, h, INK, 2);
}
function sceneChess(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [232, 222, 200]);
  const n = 4;
  const cw = w / n;
  const ch = h / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r + c) % 2 === 0) fillRect(x + c * cw, y + r * ch, cw, ch, INK);
    }
  }
  // white king
  fillCircle(x + cw * 0.5, y + ch * 0.5, Math.min(cw, ch) * 0.32, PAPER);
  fillRect(x + cw * 0.32, y + ch * 0.62, cw * 0.36, ch * 0.3, PAPER);
  drawLine(x + cw * 0.5, y + ch * 0.14, x + cw * 0.5, y + ch * 0.3, PAPER, 3);
  drawLine(x + cw * 0.38, y + ch * 0.22, x + cw * 0.62, y + ch * 0.22, PAPER, 3);
  // black queen
  fillCircle(x + cw * 2.5, y + ch * 2.5, Math.min(cw, ch) * 0.32, RED);
  fillRect(x + cw * 2.32, y + ch * 2.62, cw * 0.36, ch * 0.3, RED);
  strokeRect(x, y, w, h, INK, 2);
}

// ---------------------------------------------------------------- page
const MX = 28; // margin
const CW = W - 2 * MX; // content width 968

function kicker(y: number, label: string, c: RGB): void {
  drawText(MX, y, label, 1.7, c);
}
function sourceLine(y: number, s: string): void {
  drawText(MX, y, s, 1.5, GRAY);
}
function cardSource(x: number, y: number, s: string): void {
  drawText(x, y, s, 1.45, GRAY);
}

interface Card {
  kicker: string;
  color: RGB;
  headline: string;
  body: string;
  source: string;
  scene: (x: number, y: number, w: number, h: number) => void;
}

function drawCard(x: number, y: number, w: number, h: number, card: Card): void {
  strokeRect(x, y, w, h, INK, 1);
  let cy = y + 9;
  drawText(x + 10, cy, card.kicker, 1.5, card.color);
  cy += lineH(1.5) + 2;
  const headLines = wrapText(card.headline, w - 20, 2.2);
  headLines.slice(0, 2).forEach((ln) => {
    drawText(x + 10, cy, ln, 2.2, INK);
    cy += lineH(2.2);
  });
  cy += 4;
  const ih = 48;
  card.scene(x + 10, cy, w - 20, ih);
  cy += ih + 8;
  drawPara(x + 10, cy, card.body, 1.7, w - 20, INK, 4);
  cardSource(x + 10, y + h - 19, card.source);
}

function buildPage(): void {
  fill(PAPER);
  // ---- masthead
  let y = 24;
  drawTextCentered(W / 2, y, "THE WORLD TODAY", 6.2, INK);
  y += lineH(6.2) + 5;
  hline(MX, y, CW, INK, 4);
  y += 9;
  drawText(MX, y, "SUNDAY, 6 DECEMBER 2026", 1.9, RED);
  const right = "WORLD EDITION  •  ONE PAGE";
  drawText(W - MX - textWidth(right, 1.9), y, right, 1.9, INK);
  y += lineH(1.9) + 4;
  hline(MX, y, CW, INK, 1);
  y += 10;

  // ---- lead story
  const leadY = y;
  const leadH = 252;
  strokeRect(MX, leadY, CW, leadH, INK, 2);
  let ly = leadY + 11;
  drawText(MX + 12, ly, "LEAD STORY  •  PAKISTAN", 1.7, RED);
  ly += lineH(1.7) + 3;
  const leadHead = wrapText("HOSTAGES HELD AT PAKISTAN COPPER MINE", CW - 24, 3.6);
  leadHead.forEach((ln) => {
    drawText(MX + 12, ly, ln, 3.6, INK);
    ly += lineH(3.6);
  });
  ly += 5;
  const imgW = 330;
  const imgH = 104;
  sceneMine(MX + 12, ly, imgW, imgH);
  const bodyX = MX + 12 + imgW + 16;
  const bodyW = CW - 24 - imgW - 16;
  drawPara(
    bodyX,
    ly,
    "Militants stormed the Reko Diq copper mine in Balochistan on Thursday, taking around 30 staff hostage, among them Australians. Talks to free them were still under way.",
    1.95,
    bodyW,
    INK,
    4,
  );
  drawText(MX + 12, leadY + leadH - 22, "Source: Reuters and AP reports  •  6 December 2026", 1.55, GRAY);
  y = leadY + leadH + 10;

  // ---- row 1
  const gap = 10;
  const cw3 = (CW - 2 * gap) / 3;
  const rowH = 262;
  const row1: Card[] = [
    {
      kicker: "WASHINGTON",
      color: BLUE,
      headline: "WALTZ NAMED PRESS SECRETARY",
      body: "President Donald Trump has named UN Ambassador Mike Waltz as press secretary from 1 January 2027.",
      source: "Source: AP  •  6 Dec 2026",
      scene: sceneWhiteHouse,
    },
    {
      kicker: "ECONOMY",
      color: OCHRE,
      headline: "US LOSES 6,000 JOBS IN NOVEMBER",
      body: "US employers cut 6,000 jobs in November as jobless rate dipped to 4%, days before the Fed decision.",
      source: "Source: Dow Jones  •  6 Dec 2026",
      scene: sceneChart,
    },
    {
      kicker: "CHINA",
      color: RED,
      headline: "26 KILLED IN TUNNEL FIRE",
      body: "A lorry caught fire inside a highway tunnel in China, killing 26 people, state media said.",
      source: "Source: Xinhua  •  6 Dec 2026",
      scene: sceneTunnel,
    },
  ];
  row1.forEach((c, i) => drawCard(MX + i * (cw3 + gap), y, cw3, rowH, c));
  y += rowH + gap;

  // ---- row 2
  const row2: Card[] = [
    {
      kicker: "MIDDLE EAST",
      color: BLUE,
      headline: "GAZA FORCE DUE IN A MONTH",
      body: "The Gaza force could enter within a month, its commander said, aiming for 500 troops in 60 days.",
      source: "Source: AP  •  6 Dec 2026",
      scene: sceneGaza,
    },
    {
      kicker: "WASHINGTON",
      color: RED,
      headline: "BOLTON JAILED FOR SIX MONTHS",
      body: "Former adviser John Bolton was jailed for six months for mishandling classified material.",
      source: "Source: AP  •  6 Dec 2026",
      scene: sceneCourt,
    },
    {
      kicker: "SPORT",
      color: GREEN,
      headline: "GUKESH DRAWS GAME EIGHT",
      body: "Champion D Gukesh drew game eight of his title match against Javokhir Sindarov of Uzbekistan.",
      source: "Source: reports  •  6 Dec 2026",
      scene: sceneChess,
    },
  ];
  row2.forEach((c, i) => drawCard(MX + i * (cw3 + gap), y, cw3, rowH, c));
  y += rowH + 9;

  // ---- footer strip
  hline(MX, y, CW, INK, 2);
  y += 8;
  drawText(
    MX,
    y,
    "MARKETS: US stocks slid; Bitcoin fell below $50,000. Source: Dow Jones, 6 December 2026.",
    1.55,
    GRAY,
  );
}

function main(): void {
  const outDir = process.argv[2] ?? process.env.OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  buildPage();
  const png = encodePNG();
  writeFileSync(join(outDir, "entry.png"), png);
  // eslint-disable-next-line no-console
  console.log(`wrote ${join(outDir, "entry.png")} ${png.length} bytes`);
}

main();
