// THE WORLD TODAY — Saturday, 28 November 2026.
// A one-image front page summing up the day's world news, drawn entirely
// in code: a 5x7 bitmap font, flat vector pictograms, and a hand-written
// PNG encoder. No assets, no network, no randomness — the same bytes
// every run.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it twice; both runs must write identical bytes.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows; each row is 5 bits (bit 4 = left).
// Uppercase, digits and the punctuation the labels need. Written by hand
// for this entry: A-Z, 0-9, space . , ' : ; ! ? % - / ( ) & + =
// ---------------------------------------------------------------------------
const GLYPHS: Record<string, number[]> = {
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  J: [0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  Q: [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010],
  X: [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  Z: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
  "0": [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
  "1": [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  "2": [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
  "3": [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
  "4": [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  "5": [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  "6": [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  "7": [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  "8": [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  "9": [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0b01100, 0b01100],
  ",": [0, 0, 0, 0, 0b01100, 0b00100, 0b01000],
  "'": [0b00100, 0b00100, 0b01000, 0, 0, 0, 0],
  ":": [0, 0b01100, 0b01100, 0, 0b01100, 0b01100, 0],
  ";": [0, 0b01100, 0b01100, 0, 0b01100, 0b00100, 0b01000],
  "!": [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0, 0b00100],
  "?": [0b01110, 0b10001, 0b00001, 0b00110, 0b00100, 0, 0b00100],
  "%": [0b11001, 0b11010, 0b00010, 0b00100, 0b01000, 0b01011, 0b10011],
  "-": [0, 0, 0, 0b01110, 0, 0, 0],
  "/": [0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000],
  "(": [0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010],
  ")": [0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000],
  "&": [0b01100, 0b10010, 0b10100, 0b01000, 0b10101, 0b10010, 0b01101],
  "+": [0, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0],
  "=": [0, 0, 0b11111, 0, 0b11111, 0, 0],
};

// ---------------------------------------------------------------------------
// Canvas: an RGBA pixel buffer with flat-shape drawing primitives.
// ---------------------------------------------------------------------------
type RGB = [number, number, number];

class Canvas {
  readonly w: number;
  readonly h: number;
  readonly buf: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h * 4);
  }
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
    this.buf[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.ceil(x + w));
    const y1 = Math.min(this.h, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.set(xx, yy, c);
    }
  }
  // Filled circle by scanlines.
  circle(cx: number, cy: number, r: number, c: RGB): void {
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
      for (let x = -dx; x <= dx; x++) this.set(cx + x, cy + dy, c);
    }
  }
  // Filled ellipse by scanlines.
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
    for (let dy = -ry; dy <= ry; dy++) {
      const t = 1 - (dy * dy) / (ry * ry);
      if (t < 0) continue;
      const dx = Math.floor(rx * Math.sqrt(t));
      for (let x = -dx; x <= dx; x++) this.set(cx + x, cy + dy, c);
    }
  }
  // Filled triangle.
  triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: RGB): void {
    const minX = Math.floor(Math.min(ax, bx, cx));
    const maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy));
    const maxY = Math.ceil(Math.max(ay, by, cy));
    const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (d === 0) return;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const s = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d;
        const t = ((cx - ax) * (y - ay) - (cy - ay) * (x - ax)) / -d;
        // Barycentric test via edge functions.
        const e0 = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
        const e1 = (x - bx) * (cy - by) - (y - by) * (cx - bx);
        const e2 = (x - cx) * (ay - cy) - (y - cy) * (ax - cx);
        const inside =
          (e0 >= 0 && e1 >= 0 && e2 >= 0) || (e0 <= 0 && e1 <= 0 && e2 <= 0);
        if (inside) this.set(x, y, c);
        void s;
        void t;
      }
    }
  }
  // Thick line as a series of filled circles (simple, deterministic).
  line(x0: number, y0: number, x1: number, y1: number, thick: number, c: RGB): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    const r = Math.max(1, Math.floor(thick / 2));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      this.circle(Math.round(x0 + dx * t), Math.round(y0 + dy * t), r, c);
    }
  }
  // Starburst: a spiky polygon around (cx, cy), alternating outer/inner radius.
  burst(cx: number, cy: number, rOuter: number, rInner: number, spikes: number, c: RGB): void {
    const pts: [number, number][] = [];
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (Math.PI * i) / spikes - Math.PI / 2;
      pts.push([cx + Math.round(r * Math.cos(a)), cy + Math.round(r * Math.sin(a))]);
    }
    // Fan-triangulate around the centre.
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      this.triangle(cx, cy, p[0], p[1], q[0], q[1], c);
    }
  }

  // -- text ---------------------------------------------------------------
  textWidth(s: string, scale: number): number {
    let w = 0;
    for (const ch of s) {
      void ch;
      w += 5 * scale + scale;
    }
    return w > 0 ? w - scale : 0;
  }
  drawChar(x: number, y: number, ch: string, scale: number, c: RGB): void {
    const g = GLYPHS[ch] ?? GLYPHS["?"];
    for (let row = 0; row < 7; row++) {
      const bits = g[row];
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) {
          this.rect(x + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
  }
  drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of s) {
      this.drawChar(cx, y, ch, scale, c);
      cx += 6 * scale;
    }
  }
  drawTextCentred(cx: number, y: number, s: string, scale: number, c: RGB): void {
    this.drawText(cx - Math.floor(this.textWidth(s, scale) / 2), y, s, scale, c);
  }
  // Word-wrap a string to lines no wider than maxW (pixels). Returns lines.
  wrap(s: string, scale: number, maxW: number): string[] {
    const words = s.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const trial = cur ? cur + " " + w : w;
      if (this.textWidth(trial, scale) <= maxW || !cur) {
        cur = trial;
      } else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  drawWrapped(x: number, y: number, s: string, scale: number, c: RGB, maxW: number, lineH: number): number {
    const lines = this.wrap(s, scale, maxW);
    lines.forEach((ln, i) => this.drawText(x, y + i * lineH, ln, scale, c));
    return y + lines.length * lineH;
  }
}

// ---------------------------------------------------------------------------
// PNG encoder: 8-bit RGBA, filter 0 per scanline, zlib level 9. Deterministic.
// ---------------------------------------------------------------------------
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
  for (let i = 0; i < buf.length; i++) {
    crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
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

function encodePng(cv: Canvas): Buffer {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0; // filter: none
    Buffer.from(cv.buf.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Palette and layout.
// ---------------------------------------------------------------------------
const NAVY: RGB = [14, 34, 51];
const NAVY2: RGB = [24, 52, 74];
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [18, 28, 38];
const AMBER: RGB = [232, 163, 23];
const AMBER_DK: RGB = [198, 132, 8];
const WHITE: RGB = [250, 248, 242];
const RED: RGB = [192, 57, 43];
const RED_LT: RGB = [224, 94, 70];
const ORANGE: RGB = [230, 126, 34];
const TEAL: RGB = [27, 127, 122];
const BLUE: RGB = [46, 111, 183];
const SKY: RGB = [38, 68, 110];
const PURPLE: RGB = [108, 74, 176];
const GREEN: RGB = [46, 125, 50];
const GREY: RGB = [120, 128, 138];
const SMOKE: RGB = [168, 172, 178];

const MARGIN = 16;
const PANEL_W = 496;
const PANEL_H = 292;
const GRID_Y = 164;
const STRIP_Y = 776;

interface Panel {
  tab: string;
  tabColor: RGB;
  headline: string;
  sub: string;
  draw: (cv: Canvas, x: number, y: number, w: number, h: number) => void;
}

// -- pictograms (flat shapes inside a panel's picture band) -----------------

// 1. Afghanistan: a schoolhouse under an orange blast burst.
function drawBlast(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [250, 226, 196]);
  // Ground.
  cv.rect(x, y + h - 26, w, 26, [196, 168, 128]);
  // Schoolhouse.
  const bx = x + 52;
  const by = y + h - 96;
  cv.rect(bx, by, 150, 70, [247, 240, 214]);
  cv.triangle(bx - 12, by, bx + 75, by - 34, bx + 162, by, RED);
  cv.rect(bx + 62, by + 34, 26, 36, [90, 60, 40]);
  for (const wx of [bx + 14, bx + 44, bx + 104, bx + 122]) {
    cv.rect(wx, by + 12, 18, 18, SKY);
  }
  // Smoke puffs.
  cv.circle(x + 300, y + 46, 16, SMOKE);
  cv.circle(x + 322, y + 30, 20, SMOKE);
  cv.circle(x + 348, y + 48, 14, SMOKE);
  // Blast burst over the roof.
  cv.burst(x + 138, y + 42, 46, 22, 10, ORANGE);
  cv.burst(x + 138, y + 42, 30, 14, 10, AMBER);
  cv.circle(x + 138, y + 42, 10, WHITE);
}

// 2. Taiwan: a ballot box with a checked ballot, and a 62% badge.
function drawVote(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [214, 236, 230]);
  cv.rect(x, y + h - 26, w, 26, [168, 196, 182]);
  // Ballot box.
  const bx = x + 96;
  const by = y + h - 92;
  cv.rect(bx, by, 120, 66, TEAL);
  cv.rect(bx - 8, by - 10, 136, 12, [18, 90, 86]);
  // Ballot going in, with a check.
  cv.rect(bx + 40, by - 52, 40, 46, WHITE);
  cv.line(bx + 48, by - 30, bx + 56, by - 20, 5, GREEN);
  cv.line(bx + 56, by - 20, bx + 74, by - 42, 5, GREEN);
  // 62% badge.
  cv.circle(x + 330, y + 58, 46, AMBER);
  cv.circle(x + 330, y + 58, 38, [250, 220, 130]);
  cv.drawTextCentred(x + 330, y + 40, "62%", 4, INK);
  cv.drawTextCentred(x + 330, y + 72, "YES", 3, INK);
}

// 3. Ukraine: night sky, three drones, an intercept burst.
function drawDrones(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [16, 26, 52]);
  // Stars.
  for (const [sx, sy] of [[40, 22], [90, 44], [150, 18], [210, 40], [260, 20], [330, 42], [400, 24]] as [number, number][]) {
    cv.rect(x + sx, y + sy, 3, 3, WHITE);
  }
  // Ground line.
  cv.rect(x, y + h - 22, w, 22, [30, 44, 66]);
  const drone = (dx: number, dy: number, s: number): void => {
    cv.rect(x + dx - 3 * s, y + dy - 2, 6 * s, 4, [200, 205, 215]);
    cv.rect(x + dx - 2, y + dy - 3 * s, 4, 6 * s, [200, 205, 215]);
    cv.circle(x + dx - 3 * s, y + dy - 3 * s, 3, [200, 205, 215]);
    cv.circle(x + dx + 3 * s, y + dy - 3 * s, 3, [200, 205, 215]);
    cv.circle(x + dx - 3 * s, y + dy + 3 * s, 3, [200, 205, 215]);
    cv.circle(x + dx + 3 * s, y + dy + 3 * s, 3, [200, 205, 215]);
  };
  drone(90, 56, 3);
  drone(210, 34, 3);
  drone(300, 66, 2);
  // Intercept burst on the right.
  cv.burst(x + 400, y + 62, 34, 16, 9, RED_LT);
  cv.burst(x + 400, y + 62, 20, 9, 9, AMBER);
  cv.circle(x + 400, y + 62, 7, WHITE);
}

// 4. Victoria: a columned parliament building with a ballot box.
function drawParliament(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, [226, 228, 244]);
  cv.rect(x, y + h - 26, w, 26, [176, 182, 200]);
  // Sun.
  cv.circle(x + 396, y + 34, 22, AMBER);
  // Pediment and columns.
  const bx = x + 76;
  const by = y + h - 98;
  cv.triangle(bx - 10, by, bx + 120, by - 30, bx + 250, by, PURPLE);
  cv.rect(bx, by, 240, 10, [80, 56, 128]);
  for (let i = 0; i < 5; i++) {
    cv.rect(bx + 12 + i * 46, by + 10, 16, 56, WHITE);
  }
  cv.rect(bx, by + 66, 240, 8, [80, 56, 128]);
  // Steps.
  cv.rect(bx - 8, by + 74, 256, 6, [140, 146, 164]);
  // Small ballot box in front.
  cv.rect(x + 330, by + 40, 44, 34, BLUE);
  cv.rect(x + 326, by + 34, 52, 7, NAVY);
  cv.line(x + 342, by + 56, x + 348, by + 62, 4, WHITE);
  cv.line(x + 348, by + 62, x + 362, by + 46, 4, WHITE);
}

const PANELS: Panel[] = [
  {
    tab: "AFGHANISTAN",
    tabColor: RED,
    headline: "BLAST BESIDE SCHOOL KILLS 10",
    sub: "DEPOT BLAST: 110 HURT, MOST CHILDREN",
    draw: drawBlast,
  },
  {
    tab: "TAIWAN",
    tabColor: TEAL,
    headline: "TAIWAN VOTES, BACKS NUCLEAR",
    sub: "KMT HOLDS TAIPEI. 62% SAY YES TO NUCLEAR.",
    draw: drawVote,
  },
  {
    tab: "UKRAINE",
    tabColor: SKY,
    headline: "RECORD DRONE NIGHT",
    sub: "RUSSIA CLAIMS 1,246 DOWNED. 9 KILLED.",
    draw: drawDrones,
  },
  {
    tab: "VICTORIA, AUSTRALIA",
    tabColor: PURPLE,
    headline: "LABOR SWEPT OUT IN VICTORIA",
    sub: "WILSON, 36, FIRST WOMAN LIBERAL PREMIER.",
    draw: drawParliament,
  },
];

const STRIP: [string, string, RGB][] = [
  ["MYANMAR", "WEDDING STRIKE KILLS ABOUT 20", RED],
  ["FALKLANDS", "OIL DRILLING GOES AHEAD", BLUE],
  ["SAUDI ARABIA", "HOUTHI MISSILE DOWNED", ORANGE],
  ["GULF OF ADEN", "SHIP SEIZED. CREW SAFE", TEAL],
  ["ISRAEL", "NETANYAHU OFFERS RIVAL PM FIRST", PURPLE],
  ["BELGIUM", "GOOGLE BUILD HALTED", GREEN],
];

// ---------------------------------------------------------------------------
// Compose the page.
// ---------------------------------------------------------------------------
function compose(): Canvas {
  const cv = new Canvas(W, H);
  cv.rect(0, 0, W, H, NAVY);

  // Masthead.
  cv.drawTextCentred(W / 2, 18, "THE WORLD TODAY", 7, WHITE);
  cv.rect(MARGIN, 96, W - 2 * MARGIN, 4, AMBER);
  cv.drawTextCentred(W / 2, 114, "SATURDAY, 28 NOVEMBER 2026", 4, AMBER);

  // Four main panels, 2 x 2.
  PANELS.forEach((p, i) => {
    const px = MARGIN + (i % 2) * (PANEL_W + 16);
    const py = GRID_Y + Math.floor(i / 2) * (PANEL_H + 16);
    cv.rect(px, py, PANEL_W, PANEL_H, PAPER);
    // Region tab.
    const tabW = cv.textWidth(p.tab, 3) + 28;
    cv.rect(px, py, tabW, 30, p.tabColor);
    cv.drawText(px + 14, py + 5, p.tab, 3, WHITE);
    // Picture band.
    p.draw(cv, px + 12, py + 42, PANEL_W - 24, 118);
    // Headline + subline.
    const tx = px + 16;
    const tw = PANEL_W - 32;
    cv.drawWrapped(tx, py + 176, p.headline, 4, INK, tw, 34);
    cv.drawWrapped(tx, py + 244, p.sub, 3, [64, 72, 82], tw, 22);
  });

  // Also-today strip.
  cv.rect(MARGIN, STRIP_Y, W - 2 * MARGIN, 232, NAVY2);
  cv.rect(MARGIN, STRIP_Y, W - 2 * MARGIN, 3, AMBER);
  cv.drawText(MARGIN + 14, STRIP_Y + 14, "ALSO TODAY", 4, AMBER);
  const colW = Math.floor((W - 2 * MARGIN - 28 - 2 * 20) / 3);
  STRIP.forEach(([place, line, color], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const sx = MARGIN + 14 + col * (colW + 20);
    const sy = STRIP_Y + 58 + row * 88;
    cv.rect(sx, sy + 2, 12, 12, color);
    cv.drawText(sx + 20, sy - 2, place, 3, WHITE);
    cv.drawWrapped(sx + 20, sy + 22, line, 3, [205, 212, 222], colW - 20, 22);
  });

  return cv;
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const png = encodePng(compose());
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${outPath} ${png.length} bytes sha256=${sha}`);
}

main();
