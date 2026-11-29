// News Image 28 Nov 2026 — a code-drawn newspaper front page.
// Node 22, standard library only (fs, zlib, path). No network, no clock,
// no randomness: two runs write byte-identical PNGs to MAKEFUN_OUTPUT_DIR.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER = [246, 241, 227];
const INK = [20, 20, 20];
const NAVY = [22, 41, 77];
const RED = [179, 38, 30];
const GOLD = [201, 162, 39];
const SKY = [174, 205, 226];
const SEA = [64, 110, 150];
const ORANGE = [224, 122, 31];
const GREY = [110, 108, 100];
const WHITE = [255, 255, 255];
const CREAM = [255, 250, 235];

// ---- raster canvas (RGB, row-major) ----
const px = new Uint8Array(W * H * 3);
function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0);
  const x1 = Math.min(W, (x + w) | 0), y1 = Math.min(H, (y + h) | 0);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; i += 3;
    }
  }
}
function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function hline(x0, x1, y, c) {
  for (let x = x0; x <= x1; x++) setPx(x, y, c);
}
function vline(x, y0, y1, c) {
  for (let y = y0; y <= y1; y++) setPx(x, y, c);
}
function drawLine(x0, y0, x1, y1, c, t) {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const half = Math.floor(t / 2);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (dx * s) / steps);
    const y = Math.round(y0 + (dy * s) / steps);
    for (let a = -half; a <= half; a++)
      for (let b = -half; b <= half; b++) setPx(x + a, y + b, c);
  }
}
function fillCircle(cx, cy, r, c) {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -w; x <= w; x++) setPx(cx + x, cy + y, c);
  }
}
function fillEllipse(cx, cy, rx, ry, c) {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    for (let x = -w; x <= w; x++) setPx(cx + x, cy + y, c);
  }
}
function ring(cx, cy, r, c, t) {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      setPx(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
}
function fillPoly(points, c) {
  let minY = H, maxY = 0;
  for (const p of points) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) setPx(x, y, c);
    }
  }
}

// ---- PNG encoder ----
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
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
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- 5x7 bitmap font (uppercase only; text is uppercased on draw) ----
const FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
};
const DIGITS = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};
const PUNCT = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "10011", "10011"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "*": ["00000", "00100", "10101", "01110", "10101", "00100", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
};
function glyph(ch) {
  if (ch >= "A" && ch <= "Z") return FONT[ch];
  if (ch >= "0" && ch <= "9") return DIGITS[ch];
  return PUNCT[ch] || PUNCT[" "];
}
function charW(scale) { return 6 * scale; }
function textW(s, scale) { return s.length * charW(scale) - scale; }
function drawChar(x, y, ch, scale, c) {
  const g = glyph(ch);
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(x, y, s, scale, c) {
  const up = s.toUpperCase();
  for (let i = 0; i < up.length; i++) drawChar(x + i * charW(scale), y, up[i], scale, c);
  return x + textW(up, scale);
}
function drawTextCentered(cx, y, s, scale, c) {
  const w = textW(s.toUpperCase(), scale);
  return drawText(cx - Math.floor(w / 2), y, s, scale, c);
}
// Word-wrap text into lines of at most maxW pixels; returns lines.
function wrapText(s, scale, maxW) {
  const words = s.toUpperCase().split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textW(trial, scale) <= maxW || !cur) cur = trial;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawPara(x, y, s, scale, maxW, c, lineGap) {
  const lines = wrapText(s, scale, maxW);
  const lh = 8 * scale + (lineGap || 0);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i], scale, c);
  return y + lines.length * lh;
}
function kicker(x, y, s, c) {
  drawText(x, y, s, 2, c || RED);
  fillRect(x, y + 18, textW(s.toUpperCase(), 2), 3, c || RED);
  return y + 26;
}
function rule(x, y, w, c, t) { fillRect(x, y, w, t || 2, c || INK); }

// ---- masthead ----
function drawMasthead() {
  fillRect(8, 8, 1008, 108, NAVY);
  fillRect(8, 112, 1008, 4, GOLD);
  drawTextCentered(512, 24, "THE WORLD TODAY", 6, WHITE);
  drawTextCentered(512, 76, "SATURDAY 28 NOVEMBER 2026", 3, GOLD);
  fillRect(8, 8, 1008, 4, GOLD);
}

// ---- lead illustration: quake over a coastal skyline ----
function drawQuakeArt(x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  // sun
  fillCircle(x + w - 70, y + 46, 26, GOLD);
  // distant hills
  fillPoly([[x, y + h], [x, y + h - 58], [x + 130, y + h - 96], [x + 260, y + h - 52], [x + 420, y + h - 88], [x + w, y + h - 60], [x + w, y + h]], [150, 178, 205]);
  // skyline silhouettes
  const base = y + h - 84;
  const blds = [[0, 90, 108], [96, 64, 112], [166, 110, 96], [282, 76, 110], [364, 96, 100], [466, 70, 112]];
  for (const b of blds) {
    fillRect(x + b[0], base - b[2], b[1], b[2] + 84, NAVY);
    for (let wy = base - b[2] + 12; wy < base - 8; wy += 18)
      for (let wx = x + b[0] + 10; wx < x + b[0] + b[1] - 12; wx += 20)
        fillRect(wx, wy, 9, 11, [255, 214, 120]);
  }
  // ground + crack
  fillRect(x, y + h - 84, w, 84, [96, 84, 66]);
  drawLine(x + 40, y + h - 84, x + 150, y + h - 40, INK, 5);
  drawLine(x + 150, y + h - 40, x + 210, y + h - 84, INK, 5);
  drawLine(x + 210, y + h - 84, x + 330, y + h - 30, INK, 5);
  drawLine(x + 330, y + h - 30, x + 430, y + h - 84, INK, 5);
  drawLine(x + 430, y + h - 84, x + w - 30, y + h - 46, INK, 5);
  // seismic zigzag across the sky
  let zx = x + 20, zy = y + 96;
  const zig = [[0, 0], [34, -26], [52, 14], [86, -30], [104, 10], [140, -28], [158, 12], [196, -26], [214, 8], [252, -30], [270, 6], [306, -24], [330, 0]];
  for (let i = 0; i + 1 < zig.length; i++)
    drawLine(zx + zig[i][0], zy + zig[i][1], zx + zig[i + 1][0], zy + zig[i + 1][1], RED, 5);
  // small plane banking away
  fillPoly([[x + 430, y + 52], [x + 500, y + 40], [x + 512, y + 48], [x + 452, y + 62]], NAVY);
  fillPoly([[x + 470, y + 46], [x + 486, y + 26], [x + 492, y + 44]], NAVY);
  // M5.0 badge
  fillCircle(x + w - 62, y + 150, 46, RED);
  ring(x + w - 62, y + 150, 46, WHITE, 3);
  drawTextCentered(x + w - 62, y + 138, "M5.0", 3, WHITE);
  drawTextCentered(x + w - 62, y + 162, "QUAKE", 2, WHITE);
}
function drawLead() {
  const x = 16, y = 128, w = 600;
  kicker(x, y, "SOUTHERN CALIFORNIA", RED);
  drawText(x, y + 30, "QUAKE SHAKES", 4, INK);
  drawText(x, y + 64, "SOUTHERN CALIFORNIA", 4, INK);
  rule(x, y + 104, w, INK, 3);
  drawPara(x, y + 116,
    "Magnitude-5.0 tremor off Manhattan Beach, followed by a second large shock and dozens of aftershocks. Glass shattered at LAX; a Delta jet aborted its landing.",
    2, w, INK, 3);
  drawQuakeArt(x, y + 202, w, 200);
  drawText(x, y + 408, "A 5.0 TREMOR AND ITS AFTERSHOCKS RATTLED THE COAST.", 2, GREY);
}

// ---- right column: parade + Trump ----
function drawBalloons(x, y, w, h) {
  fillRect(x, y, w, h, [214, 232, 244]);
  // confetti
  const conf = [[20, 12, RED], [70, 8, GOLD], [120, 16, NAVY], [170, 10, ORANGE], [220, 18, RED], [270, 10, GOLD], [310, 14, NAVY], [45, 24, ORANGE], [150, 26, RED], [250, 24, GOLD], [300, 28, ORANGE]];
  for (const c of conf) fillRect(x + c[0], y + c[1], 7, 7, c[2]);
  // three balloons with strings
  const bals = [[70, 40, 26, 30, RED], [180, 36, 23, 27, GOLD], [285, 42, 25, 29, NAVY]];
  for (const b of bals) {
    drawLine(x + b[0], y + b[1] + b[3], x + b[0] - 12, y + h - 4, INK, 2);
    drawLine(x + b[0], y + b[1] + b[3], x + b[0] + 12, y + h - 4, INK, 2);
    fillEllipse(x + b[0], y + b[1], b[2], b[3], b[4]);
    fillRect(x + b[0] - 4, y + b[1] + b[3] - 2, 8, 6, b[4]);
  }
  fillRect(x, y + h - 6, w, 6, [96, 84, 66]);
}
function drawCapitol(x, y, w, h) {
  fillRect(x, y, w, h, [232, 224, 200]);
  const cx = x + Math.floor(w / 2), base = y + h - 6;
  // compact dome
  fillPoly([[cx - 26, base - 26], [cx - 26, base - 36], [cx, base - 48], [cx + 26, base - 36], [cx + 26, base - 26]], NAVY);
  fillRect(cx - 2, base - 54, 4, 7, NAVY);
  fillCircle(cx, base - 55, 3, GOLD);
  // drum + columns
  fillRect(cx - 30, base - 26, 60, 26, CREAM);
  for (let i = 0; i < 3; i++) fillRect(cx - 24 + i * 20, base - 22, 7, 22, NAVY);
  fillRect(cx - 34, base - 28, 68, 4, NAVY);
  // wings
  fillRect(x + 8, base - 16, 74, 16, CREAM);
  fillRect(x + w - 82, base - 16, 74, 16, CREAM);
  fillRect(x + 8, base - 19, 74, 4, NAVY);
  fillRect(x + w - 82, base - 19, 74, 4, NAVY);
  // flags
  drawLine(x + 26, base - 19, x + 26, base - 38, INK, 2);
  fillPoly([[x + 26, base - 38], [x + 44, base - 34], [x + 26, base - 30]], RED);
  drawLine(x + w - 26, base - 19, x + w - 26, base - 38, INK, 2);
  fillPoly([[x + w - 26, base - 38], [x + w - 44, base - 34], [x + w - 26, base - 30]], RED);
}
function drawRightCol() {
  const x = 640, w = 368;
  let y = 128;
  kicker(x, y, "NEW YORK", RED);
  drawText(x, y + 30, "MACY'S 100TH,", 3, INK);
  drawText(x, y + 56, "TWO DAYS LATE", 3, INK);
  drawBalloons(x, y + 88, w, 68);
  drawPara(x, y + 164,
    "First-ever weather do-over: 100 balloons, 1,000 clowns, two days after the nor'easter.",
    2, w, INK, 3);
  rule(x, 360, w, GREY, 2);
  y = 372;
  kicker(x, y, "WASHINGTON", RED);
  drawText(x, y + 30, "TRUMP HOLDS COURSE", 3, INK);
  drawCapitol(x, y + 62, w, 60);
  drawPara(x, y + 130,
    "Democrats took the House and Senate; no pivot expected.",
    2, w, INK, 3);
}

// ---- middle band: Taiwan + Russia drones ----
function drawBallotArt(x, y, w, h) {
  fillRect(x, y, w, h, [232, 224, 200]);
  // ballot box with a paper ballot and a red check
  fillRect(x + 20, y + 12, 130, 42, CREAM);
  fillRect(x + 20, y + 12, 130, 6, NAVY);
  fillRect(x + 70, y + 2, 34, 12, WHITE);
  drawLine(x + 76, y + 8, x + 82, y + 13, RED, 3);
  drawLine(x + 82, y + 13, x + 98, y + 2, RED, 3);
  fillRect(x + 20, y + 48, 130, 6, NAVY);
  // the winning share
  drawText(x + 200, y + 12, "54%", 4, NAVY);
  drawText(x + 200, y + 46, "OF THE VOTE", 2, INK);
}
function drawDroneArt(x, y, w, h) {
  fillRect(x, y, w, h, [16, 24, 46]);
  // stars
  const stars = [[30, 10], [90, 16], [160, 8], [230, 14], [300, 10], [370, 16], [430, 8], [60, 22], [200, 20], [340, 22]];
  for (const s of stars) fillRect(x + s[0], y + s[1], 3, 3, WHITE);
  // drones: small crosses with red lights
  const drones = [[70, 28], [150, 20], [240, 32], [330, 24], [410, 34], [110, 46], [290, 48]];
  for (const d of drones) {
    fillRect(x + d[0] - 7, y + d[1] - 1, 15, 3, WHITE);
    fillRect(x + d[0] - 1, y + d[1] - 7, 3, 15, WHITE);
    fillCircle(x + d[0], y + d[1], 3, RED);
  }
  // interception bursts
  fillCircle(x + 120, y + 44, 12, ORANGE);
  fillCircle(x + 120, y + 44, 7, GOLD);
  fillCircle(x + 360, y + 40, 10, ORANGE);
  fillCircle(x + 360, y + 40, 6, GOLD);
  drawLine(x + 120, y + 44, x + 150, y + 14, [255, 200, 120], 2);
  drawLine(x + 360, y + 40, x + 330, y + 12, [255, 200, 120], 2);
  // ground line
  fillRect(x, y + h - 8, w, 8, [40, 40, 40]);
}
function drawMiddle() {
  const y = 572;
  rule(16, y - 8, 992, INK, 3);
  // Taiwan
  let x = 16; const w = 484;
  kicker(x, y, "TAIPEI", RED);
  drawText(x, y + 30, "TAIWAN VOTES: KMT", 3, INK);
  drawText(x, y + 56, "HOLDS NORTH", 3, INK);
  drawBallotArt(x, y + 92, w, 66);
  drawPara(x, y + 168,
    "Taipei Mayor Chiang Wan-an re-elected with about 54%. DPP gained in south and centre; six big cities split 3-3.",
    2, w, INK, 3);
  // Russia drones
  x = 524;
  kicker(x, y, "KYIV", RED);
  drawText(x, y + 30, "RUSSIA FIRES 162", 3, INK);
  drawText(x, y + 56, "DRONES AT UKRAINE", 3, INK);
  drawDroneArt(x, y + 92, w, 66);
  drawPara(x, y + 168,
    "74 of them jet-powered; 141 shot down or jammed in overnight strikes into Saturday. 10 killed, 55 injured.",
    2, w, INK, 3);
}

// ---- ALSO strip ----
function drawAlso() {
  const y = 808;
  rule(16, y, 992, RED, 4);
  drawText(16, y + 12, "ALSO", 3, RED);
  drawText(120, y + 12, "MORE OF THE DAY IN BRIEF", 2, GREY);
  const col1 = [
    "NETANYAHU OFFERS EISENKOT FIRST TURN AS PM IN ROTATION UNITY GOVT",
    "US DISABLES SHIP BREACHING IRAN BLOCKADE IN GULF OF OMAN",
    "HOUTHI STRIKE HITS ARAMCO JAZAN REFINERY; 1 KILLED",
    "KUWAIT DRONE ATTACK KILLS 2 ITALIAN TECHNICIANS",
  ];
  const col2 = [
    "EU FAILS TO APPROVE 45BN EURO LOAN FOR UKRAINE",
    "FCC CLEARS SPACEX PLAN FOR ONE MILLION SATELLITES",
    "ARGENTINA BANS CENTRAL BANK FROM PRINTING MONEY",
    "BRENT CRUDE ABOUT $95.44; POWER BACK FOR HUNDREDS OF THOUSANDS",
  ];
  const cols = [[16, col1], [524, col2]];
  for (const c of cols) {
    for (let i = 0; i < c[1].length; i++) {
      const iy = y + 40 + i * 40;
      fillRect(c[0], iy + 3, 10, 10, RED);
      drawPara(c[0] + 20, iy, c[1][i], 2, 464, INK, 3);
    }
  }
}

// ---- page ----
function main() {
  fillRect(0, 0, W, H, PAPER);
  // double frame
  rule(4, 4, 1016, INK, 3); rule(4, 1017, 1016, INK, 3);
  vline(4, 4, 1017, INK); vline(1019, 4, 1017, INK);
  drawMasthead();
  drawLead();
  drawRightCol();
  drawMiddle();
  drawAlso();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const buf = encodePNG();
  writeFileSync(join(outDir, "entry.png"), buf);
  console.error("wrote entry.png " + buf.length + " bytes, " + W + "x" + H);
}
main();
