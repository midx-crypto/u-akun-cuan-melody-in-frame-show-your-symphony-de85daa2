// Melody in Frame — SYMPHONY Prelude "Your Melody" panel.
// Deterministic, stdlib only, no network, no Date/time, no randomness.
// Renders at 2x (2048) then box-downsamples to 1024x1024 PNG.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 2048;
const FINAL = 1024;
const S = 2; // working scale: final coords * 2

const IVORY: [number, number, number] = [248, 244, 234];
const INK: [number, number, number] = [32, 36, 46];
const GOLD: [number, number, number] = [168, 132, 44];
const GOLD_SOFT: [number, number, number] = [196, 168, 96];

const buf = new Uint8Array(W * W * 3);
for (let i = 0; i < W * W; i++) {
  buf[i * 3] = IVORY[0]; buf[i * 3 + 1] = IVORY[1]; buf[i * 3 + 2] = IVORY[2];
}

function blend(x: number, y: number, c: [number, number, number], a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= W || a <= 0) return;
  if (a > 1) a = 1;
  const i = (y * W + x) * 3;
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
}
function fillCircle(cx: number, cy: number, r: number, c: [number, number, number]): void {
  const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(W - 1, Math.ceil(cx + r + 1));
  const y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(W - 1, Math.ceil(cy + r + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    let a = 0;
    if (d <= r - 0.7) a = 1; else if (d <= r + 0.7) a = (r + 0.7 - d) / 1.4;
    if (a > 0) blend(x, y, c, a);
  }
}
function drawLine(x1: number, y1: number, x2: number, y2: number, w: number, c: [number, number, number]): void {
  const r = w / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const x0 = Math.max(0, Math.floor(Math.min(x1, x2) - r - 1)), x1b = Math.min(W - 1, Math.ceil(Math.max(x1, x2) + r + 1));
  const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - r - 1)), y1b = Math.min(W - 1, Math.ceil(Math.max(y1, y2) + r + 1));
  for (let y = y0; y <= y1b; y++) for (let x = x0; x <= x1b; x++) {
    const px = x + 0.5, py = y + 0.5;
    let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    let a = 0;
    if (d <= r - 0.7) a = 1; else if (d <= r + 0.7) a = (r + 0.7 - d) / 1.4;
    if (a > 0) blend(x, y, c, a);
  }
  fillCircle(x1, y1, r, c);
  fillCircle(x2, y2, r, c);
}
function polyline(pts: number[][], w: number, c: [number, number, number]): void {
  for (let i = 0; i + 1 < pts.length; i++) drawLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
}
function bezier(p0: number[], p1: number[], p2: number[], p3: number[], w: number, c: [number, number, number], n: number): void {
  let prev: number[] | null = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    if (prev) drawLine(prev[0], prev[1], x, y, w, c);
    prev = [x, y];
  }
}
function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  const x0 = Math.max(0, Math.round(x)), x1 = Math.min(W, Math.round(x + w));
  const y0 = Math.max(0, Math.round(y)), y1 = Math.min(W, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const i = (yy * W + xx) * 3;
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
  }
}
function strokeRect(x: number, y: number, w: number, h: number, t: number, c: [number, number, number]): void {
  fillRect(x, y, w, t, c); fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c); fillRect(x + w - t, y, t, h, c);
}
function filledEllipse(cx: number, cy: number, rx: number, ry: number, deg: number, c: [number, number, number]): void {
  const a = (deg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  const x0 = Math.max(0, Math.floor(cx - rx - 2)), x1 = Math.min(W - 1, Math.ceil(cx + rx + 2));
  const y0 = Math.max(0, Math.floor(cy - ry - 2)), y1 = Math.min(W - 1, Math.ceil(cy + ry + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const u = co * dx + si * dy, v = -si * dx + co * dy;
    const val = (u / rx) * (u / rx) + (v / ry) * (v / ry);
    let al = 0;
    if (val <= 0.92) al = 1; else if (val <= 1.08) al = (1.08 - val) / 0.16;
    if (al > 0) blend(x, y, c, al);
  }
}

// ---- single-stroke vector font: glyph space x 0..10, y 0..18, baseline y=14 ----
type Glyph = { w: number; s: number[][][] };
const G: Record<string, Glyph> = {};
function g(ch: string, w: number, s: number[][][]): void { G[ch] = { w, s }; }
g("A", 10, [[[0, 14], [5, 0], [10, 14]], [[2.6, 9], [7.4, 9]]]);
g("B", 10, [[[0, 0], [0, 14]], [[0, 0], [7, 0], [9, 3], [7, 6], [0, 6]], [[0, 6], [7, 6], [9, 9], [7, 14], [0, 14]]]);
g("C", 10, [[[9, 3], [6, 0], [2, 0], [0, 4], [0, 10], [2, 14], [6, 14], [9, 11]]]);
g("D", 10, [[[0, 0], [0, 14]], [[0, 0], [7, 0], [10, 4], [10, 10], [7, 14], [0, 14]]]);
g("E", 10, [[[10, 0], [0, 0], [0, 14], [10, 14]], [[0, 7], [7, 7]]]);
g("F", 10, [[[0, 14], [0, 0], [10, 0]], [[0, 7], [7, 7]]]);
g("G", 10, [[[9, 3], [6, 0], [2, 0], [0, 4], [0, 10], [2, 14], [6, 14], [10, 14], [10, 8], [6, 8]]]);
g("H", 10, [[[0, 0], [0, 14]], [[10, 0], [10, 14]], [[0, 7], [10, 7]]]);
g("I", 5, [[[2.5, 0], [2.5, 14]], [[0, 0], [5, 0]], [[0, 14], [5, 14]]]);
g("J", 9, [[[7, 0], [7, 12], [4, 14], [1, 12]], [[0, 0], [7, 0]]]);
g("K", 10, [[[0, 0], [0, 14]], [[9, 0], [1, 7], [9, 14]]]);
g("L", 10, [[[0, 0], [0, 14], [10, 14]]]);
g("M", 11, [[[0, 14], [0, 0], [5.5, 7], [11, 0], [11, 14]]]);
g("N", 10, [[[0, 14], [0, 0], [10, 14], [10, 0]]]);
g("O", 10, [[[5, 0], [8, 1], [10, 4], [10, 10], [8, 13], [5, 14], [2, 13], [0, 10], [0, 4], [2, 1], [5, 0]]]);
g("P", 10, [[[0, 14], [0, 0], [7, 0], [10, 3], [7, 7], [0, 7]]]);
g("Q", 10, [[[5, 0], [8, 1], [10, 4], [10, 10], [8, 13], [5, 14], [2, 13], [0, 10], [0, 4], [2, 1], [5, 0]], [[6, 10], [10, 14]]]);
g("R", 10, [[[0, 14], [0, 0], [7, 0], [10, 3], [7, 7], [0, 7]], [[5, 7], [10, 14]]]);
g("S", 10, [[[9, 3], [7, 0], [3, 0], [1, 3], [1, 5], [3, 7], [8, 7], [10, 9], [10, 11], [8, 14], [4, 14], [1, 11]]]);
g("T", 10, [[[0, 0], [10, 0]], [[5, 0], [5, 14]]]);
g("U", 10, [[[0, 0], [0, 11], [2, 14], [8, 14], [10, 11], [10, 0]]]);
g("V", 10, [[[0, 0], [5, 14], [10, 0]]]);
g("W", 12, [[[0, 0], [3, 14], [6, 7], [9, 14], [12, 0]]]);
g("X", 10, [[[0, 0], [10, 14]], [[10, 0], [0, 14]]]);
g("Y", 10, [[[0, 0], [5, 7], [10, 0]], [[5, 7], [5, 14]]]);
g("Z", 10, [[[0, 0], [10, 0], [0, 14], [10, 14]]]);
g("a", 10, [[[9, 5], [9, 14]], [[8, 5], [5, 5], [2, 7], [2, 11], [4, 14], [7, 14], [9, 12]]]);
g("b", 10, [[[1, 0], [1, 14]], [[1, 8], [6, 5], [9, 7], [9, 11], [6, 14], [1, 14]]]);
g("c", 10, [[[9, 7], [7, 5], [3, 5], [1, 8], [1, 11], [3, 14], [7, 14], [9, 12]]]);
g("d", 10, [[[9, 0], [9, 14]], [[9, 8], [6, 5], [2, 7], [2, 11], [5, 14], [9, 14]]]);
g("e", 10, [[[9, 11], [7, 14], [3, 14], [1, 11], [1, 8], [3, 5], [7, 5], [9, 7], [9, 9], [1, 9]]]);
g("f", 8, [[[7, 0], [4, 1], [3, 4], [3, 14]], [[1, 6], [7, 6]]]);
g("g", 10, [[[9, 5], [6, 5], [2, 7], [2, 11], [5, 14], [9, 14], [9, 17], [7, 18], [4, 18], [2, 17]]]);
g("h", 10, [[[1, 0], [1, 14]], [[1, 8], [5, 5], [8, 6], [9, 9], [9, 14]]]);
g("i", 4, [[[2, 5], [2, 14]], [[2, 1], [2, 2]]]);
g("j", 5, [[[3, 5], [3, 16], [1, 18]], [[3, 1], [3, 2]]]);
g("k", 10, [[[1, 0], [1, 14]], [[8, 5], [1, 10], [8, 14]]]);
g("l", 4, [[[2, 0], [2, 14]]]);
g("m", 12, [[[1, 14], [1, 5], [4, 5], [6, 7], [6, 14]], [[6, 7], [8, 5], [11, 5], [11, 14]]]);
g("n", 10, [[[1, 14], [1, 5], [4, 5], [7, 6], [9, 9], [9, 14]]]);
g("o", 10, [[[5, 5], [8, 6], [9, 9], [9, 11], [8, 13], [5, 14], [2, 13], [1, 11], [1, 9], [2, 6], [5, 5]]]);
g("p", 10, [[[1, 5], [1, 18]], [[1, 8], [6, 5], [9, 7], [9, 11], [6, 14], [1, 14]]]);
g("q", 10, [[[9, 5], [9, 18]], [[9, 8], [6, 5], [2, 7], [2, 11], [5, 14], [9, 14]]]);
g("r", 8, [[[1, 14], [1, 5], [4, 5], [7, 6], [8, 8]]]);
g("s", 10, [[[8, 6], [6, 5], [3, 5], [2, 7], [2, 9], [3, 10], [7, 10], [9, 12], [8, 14], [5, 14], [2, 13]]]);
g("t", 8, [[[5, 0], [5, 14], [7, 14]], [[2, 7], [7, 7]]]);
g("u", 10, [[[1, 5], [1, 12], [3, 14], [7, 14], [9, 12], [9, 5]]]);
g("v", 10, [[[1, 5], [5, 14], [9, 5]]]);
g("w", 12, [[[1, 5], [3, 14], [6, 10], [9, 14], [11, 5]]]);
g("x", 10, [[[1, 5], [9, 14]], [[9, 5], [1, 14]]]);
g("y", 10, [[[1, 5], [5, 11], [9, 5]], [[5, 11], [4, 17], [2, 18]]]);
g("z", 10, [[[1, 5], [9, 5], [1, 14], [9, 14]]]);
g("0", 10, [[[5, 0], [8, 1], [10, 4], [10, 10], [8, 13], [5, 14], [2, 13], [0, 10], [0, 4], [2, 1], [5, 0]]]);
g("1", 8, [[[2, 3], [6, 0], [6, 14]], [[2, 14], [8, 14]]]);
g("2", 10, [[[1, 3], [3, 0], [7, 0], [9, 3], [9, 6], [0, 14], [10, 14]]]);
g("3", 10, [[[1, 2], [3, 0], [7, 0], [9, 2], [8, 5], [6, 7], [8, 9], [9, 11], [7, 14], [3, 14], [1, 12]]]);
g("4", 10, [[[7, 0], [0, 10], [10, 10]], [[7, 0], [7, 14]]]);
g("5", 10, [[[9, 0], [1, 0], [1, 6], [7, 6], [9, 8], [9, 11], [7, 14], [3, 14], [1, 12]]]);
g("6", 10, [[[9, 2], [7, 0], [3, 0], [1, 3], [0, 7], [0, 10], [2, 14], [6, 14], [9, 11], [10, 8], [8, 6], [3, 6]]]);
g("7", 10, [[[0, 0], [10, 0], [6, 14]]]);
g("8", 10, [[[5, 0], [8, 1], [9, 3], [8, 6], [5, 7], [2, 6], [1, 3], [2, 1], [5, 0]], [[5, 7], [8, 8], [9, 11], [7, 14], [3, 14], [1, 11], [2, 8], [5, 7]]]);
g("9", 10, [[[1, 12], [3, 14], [7, 14], [9, 11], [10, 7], [10, 4], [8, 0], [4, 0], [1, 3], [0, 6], [2, 8], [7, 8]]]);
g("·", 4, [[[2, 7], [2, 8]]]);
g(".", 4, [[[2, 13], [2, 14]]]);
g("'", 4, [[[2, 0], [1, 4]]]);
g("(", 6, [[[5, 0], [2, 4], [2, 10], [5, 14]]]);
g(")", 6, [[[1, 0], [4, 4], [4, 10], [1, 14]]]);
g("$", 10, [[[5, -2], [5, 16]], [[9, 4], [7, 2], [3, 2], [1, 4], [1, 6], [3, 8], [8, 8], [9, 10], [9, 12], [7, 14], [3, 14], [1, 12]]]);
g("/", 8, [[[6, 0], [2, 14]]]);
g("—", 12, [[[0, 7], [12, 7]]]);

function textWidth(text: string, cap: number, tracking: number): number {
  const sc = cap / 14;
  let w = 0;
  for (const ch of text) {
    if (ch === " ") { w += 6 * sc + tracking * cap; continue; }
    const gl = G[ch]; if (!gl) continue;
    w += (gl.w + 2) * sc + tracking * cap;
  }
  return w - tracking * cap;
}
function drawText(text: string, cxF: number, baseF: number, capF: number, col: [number, number, number], tracking: number): void {
  const sc = capF / 14;
  const sw = Math.max(2.2, capF * 0.105) * S;
  const total = textWidth(text, capF, tracking);
  let x = (cxF - total / 2) * S;
  const base = baseF * S;
  for (const ch of text) {
    if (ch === " ") { x += (6 * sc + tracking * capF) * S; continue; }
    const gl = G[ch]; if (!gl) continue;
    for (const stroke of gl.s) {
      const pts = stroke.map((p) => [x + p[0] * sc * S, base - (14 - p[1]) * sc * S]);
      if (pts.length === 1) fillCircle(pts[0][0], pts[0][1], sw / 2, col);
      else polyline(pts, sw, col);
    }
    x += (gl.w + 2) * sc * S + tracking * capF * S;
  }
}

// ---- Melody No. derived from wallet ----
const WALLET = "GgHdBb2nPVgPUYjyv4SrCPBVfFpe6AJbcaTuUQ6jpWfs";
let sum = 0; for (const ch of WALLET) sum += ch.charCodeAt(0);
const MELODY_NO = String((sum % 5000) + 1); // 3902

// ---- frame ----
strokeRect(28 * S, 28 * S, 968 * S, 968 * S, 3 * S, GOLD);
strokeRect(42 * S, 42 * S, 940 * S, 940 * S, 1.5 * S, GOLD_SOFT);

// ---- header ----
drawText("SYMPHONY · PRELUDE", 512, 118, 26, GOLD, 0.38);
drawText("YOUR MELODY", 512, 208, 74, INK, 0.08);
drawText("RHAPSODY No. 1 — SEASON 1", 512, 252, 23, INK, 0.18);
drawLine(412 * S, 280 * S, 496 * S, 280 * S, 2 * S, GOLD);
drawLine(528 * S, 280 * S, 612 * S, 280 * S, 2 * S, GOLD);
filledEllipse(512 * S, 280 * S, 5 * S, 5 * S, 45, GOLD);

// ---- Melody No. ----
drawText("MELODY No.", 512, 322, 27, GOLD, 0.28);
drawText(MELODY_NO, 512, 470, 118, INK, 0.06);
drawLine(452 * S, 500 * S, 572 * S, 500 * S, 1.5 * S, GOLD_SOFT);

// ---- staff ----
const staffTop = 584, staffGap = 24, staffX0 = 120, staffX1 = 904;
for (let i = 0; i < 5; i++) {
  drawLine(staffX0 * S, (staffTop + i * staffGap) * S, staffX1 * S, (staffTop + i * staffGap) * S, 2 * S, INK);
}
// treble clef (bezier strokes, ink)
const cw = 7 * S;
bezier([172 * S, 536 * S], [196 * S, 556 * S], [196 * S, 580 * S], [172 * S, 592 * S], cw, INK, 28);
bezier([172 * S, 592 * S], [152 * S, 604 * S], [158 * S, 628 * S], [176 * S, 636 * S], cw, INK, 28);
bezier([176 * S, 636 * S], [198 * S, 646 * S], [200 * S, 672 * S], [178 * S, 684 * S], cw, INK, 28);
bezier([178 * S, 684 * S], [152 * S, 694 * S], [148 * S, 668 * S], [168 * S, 652 * S], cw, INK, 28);
bezier([172 * S, 536 * S], [160 * S, 580 * S], [186 * S, 640 * S], [168 * S, 700 * S], cw, INK, 36);
bezier([168 * S, 700 * S], [160 * S, 722 * S], [176 * S, 738 * S], [192 * S, 726 * S], cw, INK, 28);
fillCircle(172 * S, 664 * S, 4 * S, INK);

// ---- eight notes: C4 E4 G4 A4 G4 E4 D4 C4, steps 0,2,4,5,4,2,1,0 ----
const steps = [0, 2, 4, 5, 4, 2, 1, 0];
const names = ["C", "E", "G", "A", "G", "E", "D", "C"];
const xs = [268, 352, 436, 520, 604, 688, 772, 856];
const bottomLine = staffTop + 4 * staffGap; // 680 = E4
for (let i = 0; i < 8; i++) {
  const yF = bottomLine - (steps[i] - 2) * 12;
  const xF = xs[i];
  if (steps[i] === 0) drawLine((xF - 24) * S, yF * S, (xF + 24) * S, yF * S, 2 * S, INK); // ledger line for C4
  filledEllipse(xF * S, yF * S, 17 * S, 12 * S, -18, INK);
  drawLine((xF + 15) * S, (yF - 4) * S, (xF + 15) * S, (yF - 72) * S, 3.5 * S, INK);
  drawText(names[i], xF, 752, 22, INK, 0.05);
}
// bar line after 4th note, final light-heavy bar
drawLine(562 * S, staffTop * S, 562 * S, (staffTop + 4 * staffGap) * S, 2.5 * S, INK);
drawLine(890 * S, staffTop * S, 890 * S, (staffTop + 4 * staffGap) * S, 2 * S, INK);
fillRect(898 * S, staffTop * S, 6 * S, 4 * staffGap * S, INK);

// ---- footer ----
drawText("Eight notes · one Prelude Pass", 512, 852, 24, INK, 0.06);
drawText("SYMPHONY ($OPUS) — Rhapsody No. 1", 512, 892, 21, GOLD, 0.12);

// ---- downsample 2x2 to 1024 ----
const out = new Uint8Array(FINAL * FINAL * 3);
for (let y = 0; y < FINAL; y++) for (let x = 0; x < FINAL; x++) {
  const oi = (y * FINAL + x) * 3;
  for (let ch = 0; ch < 3; ch++) {
    let ssum = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      ssum += buf[((2 * y + dy) * W + (2 * x + dx)) * 3 + ch];
    }
    out[oi + ch] = Math.round(ssum / 4);
  }
}

// ---- minimal PNG encoder (filter 0, zlib) ----
function crc32(b: Buffer): number {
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
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(FINAL, 0); ihdr.writeUInt32BE(FINAL, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const raw = Buffer.alloc(FINAL * (1 + FINAL * 3));
for (let y = 0; y < FINAL; y++) {
  raw[y * (1 + FINAL * 3)] = 0;
  Buffer.from(out.subarray(y * FINAL * 3, (y + 1) * FINAL * 3)).copy(raw, y * (1 + FINAL * 3) + 1);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log("MELODY_NO=" + MELODY_NO + " bytes=" + png.length);
