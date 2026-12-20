// Pixel art for every fish and decoration, drawn in code.
// Each sprite is built on a sparse canvas (so fins and tails can hang past the
// origin), outlined, then cropped into a Grid.
import { Grid } from './sprites';

const NAVY = '#14243d';

class Pix {
  p = new Map<string, string>();
  put(x: number, y: number, c: string): void {
    this.p.set(`${Math.trunc(x)},${Math.trunc(y)}`, c);
  }
  has(x: number, y: number): boolean {
    return this.p.has(`${x},${y}`);
  }
  ell(cx: number, cy: number, rx: number, ry: number, fn: (x: number, y: number) => string): void {
    for (let y = Math.trunc(cy - ry) - 1; y < Math.trunc(cy + ry) + 2; y++) {
      for (let x = Math.trunc(cx - rx) - 1; x < Math.trunc(cx + rx) + 2; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.put(x, y, fn(x, y));
      }
    }
  }
  outline(c = NAVY): void {
    const add = new Map<string, string>();
    for (const k of this.p.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = `${x + dx},${y + dy}`;
        if (!this.p.has(nk)) add.set(nk, c);
      }
    }
    for (const [k, v] of add) this.p.set(k, v);
  }
  toGrid(): Grid {
    this.outline();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const pts: [number, number, string][] = [];
    for (const [k, c] of this.p) {
      const [x, y] = k.split(',').map(Number);
      pts.push([x, y, c]);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const g = new Grid(x1 - x0 + 1, y1 - y0 + 1);
    for (const [x, y, c] of pts) g.set(x - x0, y - y0, c);
    return g;
  }
}

function poly(g: Pix, pts: [number, number][], c: string): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.trunc(Math.min(...ys)) - 1; y < Math.trunc(Math.max(...ys)) + 2; y++) {
    for (let x = Math.trunc(Math.min(...xs)) - 1; x < Math.trunc(Math.max(...xs)) + 2; x++) {
      const px = x + 0.5, py = y + 0.5;
      let inside = false;
      let j = pts.length - 1;
      for (let i = 0; i < pts.length; i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        j = i;
      }
      if (inside) g.put(x, y, c);
    }
  }
}
function line(g: Pix, x0: number, y0: number, x1: number, y1: number, c: string, t = 1): void {
  const n = Math.trunc(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = y0 + ((y1 - y0) * i) / n;
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) g.put(x + a, y + b, c);
  }
}
const sh = (top: string, mid: string, bot: string, cy: number, ry: number) =>
  (_x: number, y: number): string => (y < cy - ry * 0.4 ? top : y > cy + ry * 0.45 ? bot : mid);
function eye(g: Pix, x: number, y: number, big = false): void {
  g.put(x, y, '#fff'); g.put(x + 1, y, '#fff'); g.put(x, y + 1, NAVY); g.put(x + 1, y + 1, NAVY);
  if (big) { g.put(x, y - 1, '#fff'); g.put(x + 1, y - 1, '#fff'); }
}
function tail(g: Pix, x: number, cy: number, h: number, c: string, fork = false): void {
  for (let k = 0; k < h; k++) {
    for (let y = -k - 1; y < k + 2; y++) {
      if (fork && Math.abs(y) < Math.trunc(k / 2)) continue;
      g.put(x - k, Math.trunc(cy + y), c);
    }
  }
}
function finTop(g: Pix, cx: number, top: number, w: number, h: number, c: string): void {
  for (let k = 0; k < h; k++) {
    for (let x = Math.trunc(cx - w / 2 + Math.trunc(k / 2)); x < Math.trunc(cx + w / 2 - Math.trunc(k / 2)); x++) g.put(x, top - k, c);
  }
}

// ---------------------------------------------------------------- fish

function clown(): Grid {
  const g = new Pix(); const cy = 10; tail(g, 3, cy, 5, '#e8641a');
  g.ell(15, cy, 10, 6.5, sh('#ffb060', '#ff8a2a', '#e8641a', cy, 6.5));
  finTop(g, 14, cy - 6, 8, 3, '#e8641a');
  for (const [bx, bw] of [[12, 2], [19, 2], [7, 1]]) {
    for (let y = cy - 7; y < cy + 8; y++) {
      for (let x = bx; x < bx + bw; x++) if (g.has(x, y)) g.put(x, y, '#ffffff');
      for (const x of [bx - 1, bx + bw]) if (g.has(x, y) && g.p.get(`${x},${y}`) !== '#ffffff') g.put(x, y, '#2a1a14');
    }
  }
  eye(g, 21, cy - 2); return g.toGrid();
}
function tang(body: string, hi: string, dark: string, tailc: string): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 6, tailc, true);
  g.ell(15, cy, 11, 8, sh(hi, body, dark, cy, 8)); finTop(g, 15, cy - 8, 12, 3, dark);
  for (let i = 0; i < 10; i++) {
    const o = Math.trunc(Math.sin(i / 2.2) * 2);
    g.put(10 + i, cy - 2 + o, NAVY); g.put(10 + i, cy - 1 + o, NAVY);
  }
  eye(g, 22, cy - 3); g.put(21, cy + 3, NAVY); g.put(22, cy + 3, NAVY); return g.toGrid();
}
function yellowTang(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 6, '#e8b020', true);
  g.ell(15, cy, 11, 8, sh('#fff08a', '#ffd830', '#f0b020', cy, 8)); finTop(g, 15, cy - 8, 13, 4, '#f0b020');
  g.put(7, cy, '#fff'); g.put(8, cy, '#fff'); eye(g, 22, cy - 3); return g.toGrid();
}
function angel(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[6, cy], [0, cy - 8], [2, cy], [0, cy + 8]], '#f0b020');
  g.ell(14, cy, 6, 9, sh('#fff2a8', '#ffd34d', '#e8a020', cy, 9));
  poly(g, [[11, cy - 8], [10, cy - 16], [15, cy - 9]], '#f0b020');
  poly(g, [[11, cy + 8], [10, cy + 16], [15, cy + 9]], '#f0b020');
  for (const x of [11, 15]) for (let y = cy - 9; y < cy + 10; y++) if (g.has(x, y)) g.put(x, y, x === 11 ? '#2a6bf2' : '#3a4a70');
  eye(g, 17, cy - 3); return g.toGrid();
}
function puffer(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 5, cy, 3, '#d9a040');
  g.ell(13, cy, 8.5, 8.5, sh('#ffe9a0', '#f0c060', '#fff6d8', cy, 8.5));
  for (const [x, y] of [[9, 7], [14, 6], [17, 10], [11, 12], [15, 14], [8, 11], [18, 14]]) g.put(x, y, '#a8742a');
  for (let a = 0; a < 360; a += 40) {
    const r = (a * Math.PI) / 180; g.put(13 + Math.cos(r) * 10, cy + Math.sin(r) * 10, '#6b4a1a');
  }
  eye(g, 17, cy - 3, true); g.put(20, cy + 2, NAVY); g.put(21, cy + 2, NAVY); return g.toGrid();
}
function lion(): Grid {
  const g = new Pix(); const cy = 14; tail(g, 4, cy, 4, '#c8383a');
  g.ell(14, cy, 8, 5, sh('#ffd0a0', '#e8603a', '#a82a2a', cy, 5));
  for (let x = 9; x < 19; x += 2) for (let y = cy - 5; y < cy + 5; y++) if (g.has(x, y)) g.put(x, y, '#fff4d6');
  for (let i = 0, x = 8; x < 22; x += 2, i++) {
    line(g, x, cy - 5, x - 2 + (i % 3), cy - 14 + (i % 3) * 2, i % 2 ? '#e8603a' : '#fff4d6');
    line(g, x, cy + 5, x - 1, cy + 10, i % 2 ? '#e8603a' : '#fff4d6');
  }
  eye(g, 19, cy - 2); return g.toGrid();
}
function seahorse(): Grid {
  const g = new Pix();
  g.ell(8, 5, 5, 4.5, () => '#ffc534'); line(g, 12, 6, 17, 8, '#ffc534', 2);
  g.ell(8, 15, 5, 8, sh('#ffe56b', '#ffc534', '#e8932a', 15, 8));
  for (let y = 8; y < 22; y += 3) line(g, 4, y, 11, y, '#e8932a');
  const pts: [number, number][] = [[8, 22], [9, 26], [12, 28], [14, 26], [13, 24], [11, 25]];
  for (let i = 0; i < pts.length - 1; i++) line(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], '#ffc534', 2);
  poly(g, [[3, 3], [1, 7], [4, 8]], '#ff8f3a'); poly(g, [[6, 1], [10, 1], [8, -3]], '#ff8f3a');
  eye(g, 9, 3); return g.toGrid();
}
function eel(): Grid {
  const g = new Pix(); const pts: [number, number][] = [];
  for (let i = 0; i < 18; i++) pts.push([i * 2.2, 10 + Math.sin(i / 2.6) * 5]);
  pts.forEach(([x, y], i) => {
    const r = i < 16 ? 2.6 : 3.4;
    g.ell(40 - x, y, r, r, (_a, b) => (b < y ? '#3fae66' : '#8fe0a0'));
    if (i % 3 === 1) g.put(40 - x, y, '#ffe14a');
  });
  const [hx, hy] = [40 - pts[17][0], pts[17][1]];
  g.ell(hx - 2, hy, 4, 3.2, () => '#2e9858'); eye(g, Math.trunc(hx - 4), Math.trunc(hy - 2)); g.put(hx - 6, hy + 1, '#fff');
  return g.toGrid();
}
function shark(body = '#7d8fa6', top = '#5f7390', hammer = false, spots = false, w = 24, h = 7, stripes = false): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[0, cy - 9], [5, cy - 1], [3, cy], [5, cy + 1], [0, cy + 7]], top);
  g.ell(8 + w / 2, cy, w / 2, h, (_x, y) => (y < cy - h * 0.3 ? top : y > cy + h * 0.35 ? '#eef3f8' : body));
  poly(g, [[14, cy - h + 1], [19, cy - h - 8], [22, cy - h + 1]], top);
  poly(g, [[18, cy + h - 2], [14, cy + h + 5], [22, cy + h - 2]], top);
  poly(g, [[16, cy + 2], [12, cy + h + 3], [22, cy + 4]], body);
  if (spots) {
    for (let x = 10; x < 8 + w; x += 4) for (let y = cy - h + 2; y < cy + h - 1; y += 4) {
      if ((x + y) % 8 === 0 && g.has(x, y)) { g.put(x, y, '#f4f8ff'); g.put(x + 1, y, '#f4f8ff'); }
    }
  }
  if (stripes) {
    for (let x = 12; x < 8 + w - 5; x += 4) for (let y = cy - h; y < cy + 1; y++) if (g.has(x, y) && y % 3 !== 0) g.put(x, y, '#3f5170');
  }
  if (hammer) {
    const hx = 8 + w - 1;
    g.ell(hx + 2, cy - 1, 2.5, 8, () => top); eye(g, hx + 1, cy - 8); eye(g, hx + 1, cy + 5);
  } else {
    eye(g, 8 + w - 6, cy - 2);
    for (let i = 0; i < 3; i++) g.put(8 + w - 1 - i, cy + h - 3, '#fff');
  }
  return g.toGrid();
}
function manta(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[2, cy], [20, cy - 11], [34, cy], [20, cy + 11]], '#2b3f66');
  poly(g, [[8, cy], [20, cy - 3], [30, cy], [20, cy + 8]], '#dfeaff');
  poly(g, [[34, cy], [38, cy - 3], [37, cy + 1]], '#2b3f66'); poly(g, [[34, cy], [38, cy + 3], [37, cy - 1]], '#2b3f66');
  line(g, 2, cy, -8, cy + 4, '#2b3f66'); eye(g, 30, cy - 3); g.put(24, cy - 6, '#6f8fd0'); g.put(25, cy - 6, '#6f8fd0');
  return g.toGrid();
}
function ray(): Grid {
  const g = new Pix(); const cy = 10;
  g.ell(14, cy, 12, 7.5, (_x, y) => (y < cy + 2 ? '#b08850' : '#e8d8b0'));
  for (const [x, y] of [[8, 7], [12, 6], [16, 8], [11, 11], [18, 12], [22, 10]]) g.put(x, y, '#7a5a30');
  line(g, 2, cy, -10, cy + 5, '#8a6a3a'); g.put(-6, cy + 3, '#d8c898');
  eye(g, 20, cy - 3); eye(g, 24, cy - 1); return g.toGrid();
}
function octopus(): Grid {
  const g = new Pix(); const cy = 8;
  g.ell(14, cy, 8, 7.5, sh('#c89bff', '#a35de8', '#7a3fc0', cy, 7.5));
  [7, 10, 13, 16, 19, 22].forEach((x, i) => {
    for (let k = 0; k < 10; k++) {
      const xx = x + Math.sin(k / 2 + i) * 2.2 + ((i < 3 ? -1.5 : 1.5) * k) / 6;
      g.put(xx, cy + 7 + k, '#a35de8'); g.put(xx + 1, cy + 7 + k, '#7a3fc0');
      if (k % 3 === 1) g.put(xx, cy + 7 + k, '#ffd0e8');
    }
  });
  eye(g, 10, cy - 1, true); eye(g, 17, cy - 1, true); g.put(14, cy + 4, '#7a3fc0'); g.put(13, cy + 3, '#7a3fc0');
  return g.toGrid();
}
function jelly(): Grid {
  const g = new Pix(); const cy = 8;
  g.ell(12, cy, 9, 8, (_x, y) => (y < cy - 3 ? '#ffd0f0' : y < cy + 2 ? '#ff9ad0' : '#e870b8'));
  for (let y = cy + 1; y < cy + 8; y++) for (let x = 3; x < 22; x++) {
    if (g.has(x, y) && y > cy + 5 - (x % 3 === 0 ? 1 : 0)) g.p.delete(`${x},${y}`);
  }
  for (let x = 3; x < 22; x++) g.put(x, cy + 5 - (x % 3 === 0 ? 1 : 0), '#e870b8');
  [6, 10, 14, 18].forEach((x, i) => {
    for (let k = 0; k < 12; k++) g.put(x + Math.sin(k / 1.7 + i) * 1.4, cy + 6 + k, k % 2 ? '#ff9ad0' : '#ffd0f0');
  });
  for (const [x, y] of [[9, cy - 3], [10, cy - 3], [9, cy - 2]]) g.put(x, y, '#fff');
  g.put(10, cy + 1, NAVY); g.put(15, cy + 1, NAVY);
  g.outline('#b04890'); return g.toGrid();
}
function crab(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(14, cy, 8.5, 5, sh('#ff8a80', '#e8403f', '#b02828', cy, 5));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) line(g, 14 + s * 7, cy + 1 + k, 14 + s * (12 + k), cy + 6 + k * 1.5, '#c83030');
    line(g, 14 + s * 8, cy - 2, 14 + s * 12, cy - 8, '#e8403f', 2);
    g.ell(14 + s * 13, cy - 10, 3.5, 3, () => '#ff6a60');
    line(g, 14 + s * 4, cy - 5, 14 + s * 4, cy - 8, '#e8403f'); eye(g, 14 + s * 4 - (s > 0 ? 0 : 1), cy - 10);
  }
  return g.toGrid();
}
function turtle(): Grid {
  const g = new Pix(); const cy = 11;
  g.ell(14, cy, 10, 7.5, sh('#6bd68a', '#2e9e5a', '#1e7040', cy, 7.5));
  for (const [x, y] of [[10, 8], [14, 7], [18, 8], [12, 12], [16, 12], [14, 10]]) g.ell(x, y, 2.2, 2, (a, b) => ((a + b) % 2 ? '#9bf0b0' : '#3fb86a'));
  g.ell(26, cy + 1, 3.5, 3, () => '#d9c070'); eye(g, 26, cy - 1);
  poly(g, [[8, cy + 5], [2, cy + 10], [9, cy + 8]], '#d9c070'); poly(g, [[18, cy + 5], [24, cy + 11], [15, cy + 8]], '#d9c070');
  poly(g, [[4, cy], [0, cy + 2], [5, cy + 2]], '#d9c070'); return g.toGrid();
}
function angler(): Grid {
  const g = new Pix(); const cy = 14; tail(g, 3, cy, 5, '#3a2a5a');
  g.ell(14, cy, 10, 8, sh('#6a4a9a', '#4a3478', '#2c2050', cy, 8));
  line(g, 19, cy - 7, 23, cy - 14, '#6a4a9a'); line(g, 23, cy - 14, 28, cy - 12, '#6a4a9a');
  g.ell(29, cy - 11, 2.5, 2.5, () => '#fff2a0'); g.put(29, cy - 11, '#fff');
  for (let x = 18; x < 26; x += 2) poly(g, [[x, cy + 2], [x + 1, cy + 5], [x + 2, cy + 2]], '#fff');
  for (let x = 19; x < 27; x += 2) poly(g, [[x, cy + 6], [x + 1, cy + 3], [x + 2, cy + 6]], '#fff');
  eye(g, 19, cy - 3, true); return g.toGrid();
}
function sword(): Grid {
  const g = new Pix(); const cy = 12; tail(g, 3, cy, 6, '#3a5a8a', true);
  g.ell(16, cy, 13, 5, sh('#6f9bff', '#3a6ac8', '#e8f0ff', cy, 5)); poly(g, [[12, cy - 4], [18, cy - 13], [24, cy - 4]], '#2b4a8a');
  line(g, 29, cy, 44, cy, '#c8d8ee'); line(g, 29, cy + 1, 36, cy + 1, '#8fa8c8');
  eye(g, 25, cy - 2); return g.toGrid();
}
function dolphin(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[2, cy + 4], [-4, cy - 1], [-1, cy + 2], [-5, cy + 7], [3, cy + 7]], '#6f8fb8');
  g.ell(16, cy, 13, 5.5, (_x, y) => (y > cy + 1.5 ? '#e8f0ff' : y > cy - 2 ? '#8fb0d8' : '#5f80ac'));
  g.ell(4, cy + 3, 4, 2.2, () => '#6f8fb8');
  g.ell(30, cy + 1, 4, 2.2, (_x, y) => (y > cy ? '#e8f0ff' : '#8fb0d8'));
  poly(g, [[14, cy - 5], [19, cy - 12], [22, cy - 5]], '#5f80ac'); poly(g, [[18, cy + 3], [14, cy + 10], [21, cy + 5]], '#6f8fb8');
  eye(g, 26, cy - 2); return g.toGrid();
}

// ---------------------------------------------------------------- fish, round two

function goldfish(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[8, cy], [0, cy - 9], [-3, cy - 3], [-4, cy + 3], [0, cy + 9]], '#ffa030');
  for (const dy of [-5, -1, 3]) line(g, 7, cy + dy / 3, -2, cy + dy, '#ffc870');
  g.ell(15, cy, 9, 7.5, sh('#ffd080', '#ff9a1a', '#e8700a', cy, 7.5));
  finTop(g, 14, cy - 7, 10, 4, '#ffb040');
  poly(g, [[14, cy + 6], [11, cy + 11], [17, cy + 7]], '#ffb040');
  for (const [x, y] of [[12, cy - 2], [15, cy - 3], [13, cy + 1], [16, cy + 1], [10, cy + 2]]) g.put(x, y, '#ffc870');
  eye(g, 20, cy - 3); g.put(23, cy + 1, '#e8700a'); return g.toGrid();
}
function betta(): Grid {
  const g = new Pix(); const cy = 13;
  poly(g, [[10, cy], [-1, cy - 11], [-5, cy - 2], [-4, cy + 6], [0, cy + 12]], '#d82a68');
  for (const dy of [-8, -4, 0, 4, 8]) line(g, 9, cy + dy / 4, -2, cy + dy, '#ff7aa8');
  poly(g, [[13, cy - 4], [11, cy - 13], [20, cy - 5]], '#a82a98');
  poly(g, [[13, cy + 4], [9, cy + 14], [19, cy + 5]], '#a82a98');
  g.ell(17, cy, 8, 5, sh('#e8689a', '#c02060', '#7a1a48', cy, 5));
  for (let x = 12; x < 22; x += 3) for (let y = cy - 4; y < cy + 5; y++) if (g.has(x, y)) g.put(x, y, '#ff9ac0');
  eye(g, 21, cy - 2); return g.toGrid();
}
function zebrafish(): Grid {
  const g = new Pix(); const cy = 10; tail(g, 3, cy, 5, '#9ab8e0', true);
  g.ell(15, cy, 11, 5, sh('#e8f2ff', '#bcd8f0', '#e8f2ff', cy, 5));
  for (let x = 5; x < 27; x++) for (const dy of [-3, -1, 1, 3]) if (g.has(x, cy + dy) && g.p.get(`${x},${cy + dy}`) !== NAVY) g.put(x, cy + dy, dy % 2 ? '#3a64c8' : '#e8f2ff');
  for (let k = 0; k < 4; k++) g.put(2 - k, cy + (k % 2 ? 1 : -1), '#3a64c8');
  finTop(g, 14, cy - 5, 8, 2, '#9ab8e0'); eye(g, 23, cy - 2); return g.toGrid();
}
function tuna(): Grid {
  const g = new Pix(); const cy = 12; tail(g, 3, cy, 7, '#2a4a8a', true);
  g.ell(16, cy, 13, 6, sh('#2a4a8a', '#6a8ab8', '#e8f0ff', cy, 6));
  finTop(g, 15, cy - 6, 9, 4, '#2a4a8a');
  poly(g, [[16, cy + 5], [13, cy + 10], [20, cy + 6]], '#3a5a9a');
  for (let k = 0; k < 4; k++) { g.put(8 - k * 2 + 12, cy - 6 - (k === 0 ? 0 : 0), '#ffd830'); g.put(6 + k * 2, cy + 5, '#ffd830'); }
  line(g, 6, cy - 5, 14, cy - 6, '#ffd830');
  eye(g, 25, cy - 2); return g.toGrid();
}
function koi(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 6, '#ffe6d0', true);
  g.ell(15, cy, 11, 6, sh('#ffffff', '#fff2e6', '#ffe0cc', cy, 6));
  g.ell(11, cy - 2, 4, 3.2, () => '#ff5a1a'); g.ell(18, cy + 1, 3.5, 3, () => '#ff7a2a'); g.ell(23, cy - 3, 1.8, 1.8, () => '#ff5a1a');
  for (const [x, y] of [[8, cy + 2], [15, cy - 3]]) { g.put(x, y, '#2a1a14'); g.put(x + 1, y, '#2a1a14'); }
  poly(g, [[13, cy - 6], [11, cy - 11], [19, cy - 6]], '#ffd0b0'); poly(g, [[15, cy + 6], [12, cy + 11], [19, cy + 7]], '#ffd0b0');
  eye(g, 23, cy - 2); line(g, 26, cy + 2, 30, cy + 5, '#ffd0a0'); line(g, 26, cy + 3, 29, cy + 7, '#ffd0a0'); return g.toGrid();
}
function piranha(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 4, cy, 5, '#3a4a5a', true);
  g.ell(14, cy, 10, 8, sh('#7a8a9a', '#5a6a7a', '#e8602a', cy, 8));
  for (let y = cy + 2; y < cy + 8; y++) for (let x = 6; x < 24; x++) if (g.has(x, y) && y >= cy + 3) g.put(x, y, y > cy + 5 ? '#ff8a3a' : '#e8602a');
  for (const [x, y] of [[8, cy - 3], [12, cy - 5], [15, cy - 2], [10, cy - 1]]) g.put(x, y, '#c8d8e8');
  finTop(g, 13, cy - 8, 8, 3, '#3a4a5a');
  eye(g, 19, cy - 4); line(g, 18, cy - 6, 22, cy - 5, NAVY);
  g.ell(22, cy + 3, 4, 2.2, () => '#e8602a');
  for (let x = 19; x < 25; x += 2) poly(g, [[x, cy + 2], [x + 1, cy - 1], [x + 2, cy + 2]], '#fff');
  for (let x = 20; x < 26; x += 2) poly(g, [[x, cy + 5], [x + 1, cy + 2], [x + 2, cy + 5]], '#fff');
  return g.toGrid();
}
function urchin(): Grid {
  const g = new Pix(); const cx = 14, cy = 14;
  for (let a = 0; a < 360; a += 18) {
    const r = (a * Math.PI) / 180;
    line(g, cx + Math.cos(r) * 5, cy + Math.sin(r) * 5, cx + Math.cos(r) * 13, cy + Math.sin(r) * 13, a % 36 ? '#7a4aba' : '#4a2a7a');
  }
  g.ell(cx, cy, 7, 7, sh('#b080e8', '#7a4aba', '#4a2a7a', cy, 7));
  eye(g, 10, cy - 2); eye(g, 15, cy - 2); g.put(12, cy + 3, NAVY); g.put(13, cy + 3, NAVY); g.put(11, cy + 2, NAVY); g.put(14, cy + 2, NAVY);
  return g.toGrid();
}
function shrimp(): Grid {
  const g = new Pix();
  const pts: [number, number, number][] = [[24, 9, 3.4], [20, 10, 3.6], [16, 12, 3.6], [12, 14, 3.4], [8, 16, 3], [5, 18, 2.4]];
  for (const [x, y, r] of pts) g.ell(x, y, r, r, sh('#ffc8b8', '#ff9a8a', '#e8685a', y, r));
  poly(g, [[3, 18], [-3, 14], [-1, 19], [-4, 22], [3, 21]], '#ff8a7a');
  line(g, 27, 8, 36, 2, '#ff7a6a'); line(g, 27, 9, 37, 6, '#ff7a6a'); line(g, 26, 6, 29, 1, '#ff9a8a');
  for (let i = 0; i < 4; i++) line(g, 21 - i * 4, 13 + i * 2, 20 - i * 4, 17 + i * 2, '#e8685a');
  g.put(18, 11, '#fff'); g.put(14, 14, '#fff'); eye(g, 25, 7); return g.toGrid();
}
function lobster(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(17, cy, 8, 4.5, sh('#ff7a6a', '#d83a2a', '#a82418', cy, 4.5));
  for (let i = 0; i < 5; i++) g.ell(8 - i * 2.2, cy, 3.2 - i * 0.3, 3.4 - i * 0.4, (_x, y) => (y < cy ? '#e8503a' : '#b02a1a'));
  poly(g, [[-3, cy], [-7, cy - 4], [-6, cy], [-7, cy + 4]], '#c83a2a');
  for (const s of [-1, 1]) {
    line(g, 23, cy + s * 2, 29, cy + s * 6, '#d83a2a', 2);
    g.ell(31, cy + s * 7, 3.6, 2.8, (_x, y) => (y * s > cy * s + s * 7 ? '#ff6a58' : '#e8503a'));
    line(g, 24, cy + s * 3, 27, cy + s * 1, '#a82418');
  }
  line(g, 24, cy - 1, 36, cy - 10, '#ff7a6a'); line(g, 24, cy, 37, cy - 6, '#ff7a6a');
  for (let i = 0; i < 4; i++) line(g, 18 - i * 3, cy + 4, 17 - i * 3, cy + 8, '#b02a1a');
  eye(g, 23, cy - 4); return g.toGrid();
}
function flounder(): Grid {
  const g = new Pix(); const cy = 9; tail(g, 2, cy, 3, '#a88040');
  for (let x = 4; x < 28; x++) { g.put(x, cy - 5 - (x % 3 === 0 ? 1 : 0), '#a88040'); g.put(x, cy + 5 + (x % 3 === 1 ? 1 : 0), '#a88040'); }
  g.ell(16, cy, 12.5, 5, sh('#e0c088', '#c8a060', '#a88040', cy, 5));
  for (const [x, y] of [[8, cy - 1], [12, cy + 2], [16, cy - 2], [10, cy - 3], [19, cy + 2], [14, cy + 3], [6, cy + 2]]) { g.put(x, y, '#7a5a2a'); g.put(x + 1, y, '#8a6a3a'); }
  eye(g, 22, cy - 4); eye(g, 25, cy - 3); g.put(27, cy + 2, NAVY); g.put(28, cy + 2, NAVY); return g.toGrid();
}
function barracuda(): Grid {
  const g = new Pix(); const cy = 10; tail(g, 3, cy, 6, '#5a6a7a', true);
  g.ell(20, cy, 17, 3.8, sh('#5a6a7a', '#9fb0c0', '#eaf0f6', cy, 3.8));
  for (let x = 10; x < 30; x += 4) for (let y = cy - 3; y < cy + 1; y++) if (g.has(x, y)) g.put(x, y, '#4a5a6a');
  poly(g, [[12, cy - 3], [10, cy - 8], [18, cy - 3]], '#4a5a6a'); poly(g, [[22, cy + 3], [20, cy + 7], [27, cy + 3]], '#6a7a8a');
  line(g, 34, cy + 1, 40, cy + 1, '#c8d4de'); line(g, 34, cy + 2, 39, cy + 2, '#9fb0c0');
  for (let x = 35; x < 40; x += 2) g.put(x, cy, '#fff');
  eye(g, 31, cy - 2); return g.toGrid();
}
function penguin(): Grid {
  const g = new Pix();
  g.ell(12, 13, 7.5, 10, (_x, y) => (y < 10 ? '#34456a' : '#2a3a5a'));
  g.ell(14, 14, 4.8, 8, () => '#ffffff');
  g.ell(13, 5, 5.2, 4.6, () => '#2a3a5a');
  g.ell(15, 6, 2.6, 2, () => '#ffffff');
  poly(g, [[18, 5], [25, 6.5], [18, 8.5]], '#ffa020'); g.put(21, 7, '#e87a10');
  eye(g, 14, 3); g.put(10, 7, '#ffd34d'); g.put(11, 7, '#ffd34d');
  poly(g, [[8, 11], [3, 18], [8, 18]], '#1e2a48');
  g.ell(10, 23, 3.4, 1.6, () => '#ffa020'); g.ell(17, 23, 3.4, 1.6, () => '#ffa020');
  return g.toGrid();
}
function otter(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[8, cy], [-1, cy + 2], [-3, cy + 4], [8, cy + 5]], '#7a4a1e');
  g.ell(15, cy, 9.5, 6, sh('#b07a40', '#8a5a2a', '#c89a60', cy, 6));
  g.ell(25, cy - 2, 6.5, 6, () => '#8a5a2a'); g.ell(27, cy, 4.4, 3.8, () => '#f0d4a4');
  g.ell(21, cy - 7, 1.8, 1.8, () => '#6a3a14'); g.ell(28, cy - 8, 1.8, 1.8, () => '#6a3a14');
  g.put(29, cy - 1, NAVY); g.put(30, cy - 1, NAVY); g.put(29, cy + 2, '#c0905a'); g.put(28, cy + 2, '#c0905a');
  eye(g, 24, cy - 4); eye(g, 28, cy - 4);
  g.ell(20, cy + 6, 2.4, 1.6, () => '#6a3a14'); g.ell(12, cy + 6, 2.4, 1.6, () => '#6a3a14'); return g.toGrid();
}
function nautilus(): Grid {
  const g = new Pix(); const cx = 13, cy = 12;
  g.ell(25, cy + 4, 5.5, 4, () => '#ff9a80');
  for (let i = 0; i < 5; i++) line(g, 28, cy + 6, 36 + i, cy + 2 + i * 2, '#ff8a70');
  g.ell(cx, cy, 10, 10, (x, y) => {
    const a = Math.atan2(y - cy, x - cx) + Math.PI; const r = Math.hypot(x - cx, y - cy);
    return Math.floor((a / (2 * Math.PI)) * 7 + r * 0.12) % 2 ? '#fff0d8' : '#ff9a50';
  });
  g.ell(cx + 3, cy + 1, 3, 3, () => '#fff8e8'); eye(g, 23, cy + 1, true); return g.toGrid();
}
function nudibranch(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(14, cy, 12, 3.6, sh('#6aaaff', '#2a8aff', '#1a5ad0', cy, 3.6));
  for (let x = 3; x < 26; x++) g.put(x, cy + 3, '#ffd040');
  for (const x of [6, 9, 12, 15, 18]) {
    g.ell(x, cy - 5, 1.8, 2.8, () => '#ff8a2a'); g.put(x, cy - 7, '#ffd040'); g.put(x, cy - 8, '#ff5a2a');
  }
  line(g, 25, cy - 2, 28, cy - 8, '#ff8a2a'); line(g, 23, cy - 2, 24, cy - 9, '#ff8a2a'); g.put(28, cy - 9, '#ffd040'); g.put(24, cy - 10, '#ffd040');
  eye(g, 25, cy - 1); return g.toGrid();
}
function sunfish(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[7, cy - 6], [1, cy - 4], [1, cy + 4], [7, cy + 6]], '#8a9cb0');
  g.ell(17, cy, 11, 10.5, sh('#c8d6e4', '#a8b8c8', '#dae6f0', cy, 10.5));
  poly(g, [[15, cy - 9], [13, cy - 19], [20, cy - 10]], '#8a9cb0'); poly(g, [[15, cy + 9], [13, cy + 19], [20, cy + 10]], '#8a9cb0');
  for (const [x, y] of [[12, cy - 3], [16, cy + 1], [11, cy + 4], [19, cy - 5]]) g.put(x, y, '#8a9cb0');
  eye(g, 23, cy - 2, true); g.ell(27, cy + 2, 1.6, 1.4, () => '#6a7a90'); return g.toGrid();
}
function narwhal(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[4, cy + 2], [-4, cy - 3], [-1, cy + 1], [-5, cy + 6], [3, cy + 6]], '#7a90a8');
  g.ell(17, cy, 13, 6, (_x, y) => (y > cy + 2 ? '#e8f0f8' : y > cy - 2 ? '#9db2c8' : '#8aa0b8'));
  for (const [x, y] of [[9, cy - 2], [13, cy - 3], [17, cy - 1], [21, cy - 3], [11, cy + 1], [24, cy - 1]]) g.ell(x, y, 1.2, 1.2, () => '#5a7088');
  g.ell(14, cy + 6, 4, 2, () => '#7a90a8');
  line(g, 29, cy, 46, cy - 2, '#fff4d0', 2);
  for (let k = 0; k < 6; k++) g.put(31 + k * 3, cy - 1 - Math.trunc(k * 0.4), '#d8c890');
  eye(g, 26, cy - 2); return g.toGrid();
}
function orca(): Grid {
  const g = new Pix(); const cy = 13;
  poly(g, [[5, cy + 2], [-4, cy - 4], [-1, cy + 1], [-5, cy + 7], [4, cy + 7]], '#1a2030');
  g.ell(19, cy, 15, 7, (_x, y) => (y > cy + 2.5 ? '#f4f8ff' : '#1a2030'));
  g.ell(17, cy - 5, 4, 1.4, () => '#8a94a8');
  g.ell(28, cy - 3, 3, 1.6, () => '#ffffff');
  poly(g, [[15, cy - 6], [19, cy - 17], [25, cy - 6]], '#1a2030');
  g.ell(21, cy + 7, 4.5, 2.2, () => '#1a2030');
  g.ell(30, cy + 2, 2.4, 1.6, () => '#f4f8ff');
  g.put(28, cy - 2, NAVY); g.put(29, cy - 2, NAVY); return g.toGrid();
}
function bluewhale(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[6, cy + 1], [-4, cy - 7], [-1, cy], [-5, cy + 9], [5, cy + 7]], '#2a5090');
  g.ell(24, cy, 20, 8.5, sh('#3a6ab0', '#4a7ac0', '#a8c8e8', cy, 8.5));
  for (let x = 22; x < 40; x += 3) line(g, x, cy + 4, x - 3, cy + 7, '#88a8d0');
  for (const [x, y] of [[14, cy - 4], [20, cy - 5], [27, cy - 3], [33, cy - 2]]) g.put(x, y, '#6a98d0');
  poly(g, [[12, cy - 8], [10, cy - 12], [17, cy - 8]], '#2a5090');
  g.ell(24, cy + 8, 5, 2.2, () => '#2a5090');
  eye(g, 37, cy - 1); g.put(38, cy + 3, NAVY); g.put(39, cy + 3, NAVY); g.put(40, cy + 3, NAVY); return g.toGrid();
}
function seadragon(): Grid {
  const g = new Pix();
  const spine: [number, number, number][] = [];
  for (let i = 0; i < 16; i++) spine.push([26 - i * 1.5, 11 + Math.sin(i / 2.4) * 3.2 + i * 0.55, Math.max(1.6, 3.2 - i * 0.1)]);
  for (const [x, y, r] of spine) g.ell(x, y, r, r, (_x, yy) => (yy < y - r * 0.3 ? '#ffd860' : '#e8a020'));
  g.ell(28, 9, 3.4, 3, () => '#ffd860'); line(g, 30, 9, 37, 10, '#e8a020', 2); eye(g, 27, 7);
  [[3, -1], [6, -1], [9, 1], [12, 1], [15, -1]].forEach(([i, s], k) => {
    const [x, y] = spine[i];
    poly(g, [[x, y - 2], [x - 3, y - 7 * (s > 0 ? 1 : 1)], [x + 2, y - 5]], k % 2 ? '#58d8a8' : '#8a5ac8');
    poly(g, [[x, y + 2], [x - 2, y + 7], [x + 2, y + 5]], k % 2 ? '#8a5ac8' : '#58d8a8');
  });
  const [tx, ty] = spine[15]; poly(g, [[tx, ty], [tx - 5, ty + 2], [tx - 4, ty + 6], [tx, ty + 3]], '#58d8a8'); return g.toGrid();
}

// ---------------------------------------------------------------- fish, round three

function parrotfish(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 6, '#2ec4b6', true);
  g.ell(15, cy, 11, 7.5, (x, y) => (y < cy - 3 ? '#3fd0a0' : y > cy + 3 ? '#ff7ab0' : (x + y) % 5 < 2 ? '#38b8e8' : '#58d8c0'));
  finTop(g, 14, cy - 7, 10, 3, '#ff7ab0');
  poly(g, [[14, cy + 6], [11, cy + 11], [17, cy + 7]], '#ffd34d');
  for (const [x, y] of [[9, cy - 1], [13, cy + 1], [17, cy - 1], [11, cy + 3]]) g.put(x, y, '#ffe9a0');
  g.ell(25, cy + 1, 2.6, 3, () => '#ff7ab0'); g.put(25, cy + 3, '#fff'); g.put(26, cy + 3, '#fff');
  eye(g, 21, cy - 3); return g.toGrid();
}
function hermitcrab(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(10, cy - 2, 9, 9, (x, y) => {
    const a = Math.atan2(y - (cy - 2), x - 10); const r = Math.hypot(x - 10, y - (cy - 2));
    return Math.floor((a / Math.PI) * 3 + r * 0.45) % 2 ? '#fff0d8' : '#ff9ab0';
  });
  poly(g, [[8, cy - 8], [10, cy - 14], [13, cy - 8]], '#ff9ab0');
  g.ell(21, cy + 5, 5, 3.5, sh('#ffb060', '#f08a30', '#c8601a', cy + 5, 3.5));
  line(g, 24, cy + 3, 27, cy - 3, '#f08a30', 2); g.ell(28, cy - 5, 3, 2.6, () => '#ff9a40');
  line(g, 24, cy + 4, 29, cy + 1, '#f08a30');
  line(g, 22, cy + 2, 22, cy - 1, '#f08a30'); eye(g, 22, cy - 3);
  for (const x of [16, 19, 22]) line(g, x, cy + 8, x - 1, cy + 11, '#c8601a');
  return g.toGrid();
}
function starfish(): Grid {
  const g = new Pix(); const cx = 14, cy = 14;
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 5 : 13;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  poly(g, pts, '#ff8a3a');
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    line(g, cx, cy, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, '#ffc070');
    for (const t of [0.45, 0.8]) g.put(cx + Math.cos(a) * 12 * t + 1, cy + Math.sin(a) * 12 * t, '#d8581a');
  }
  g.ell(cx, cy, 3, 3, () => '#ffd8a0');
  eye(g, 11, cy - 2); eye(g, 15, cy - 2); g.put(13, cy + 2, NAVY); g.put(14, cy + 2, NAVY); return g.toGrid();
}
function boxfish(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 5, cy, 3, '#f0b020');
  for (let y = cy - 7; y <= cy + 7; y++) for (let x = 6; x <= 22; x++) {
    const cut = (x < 8 || x > 20) && (y < cy - 5 || y > cy + 5);
    if (!cut) g.put(x, y, y < cy - 3 ? '#fff08a' : y > cy + 4 ? '#e8a818' : '#ffd830');
  }
  for (const [x, y] of [[9, cy - 4], [13, cy - 4], [17, cy - 4], [11, cy], [15, cy], [19, cy], [9, cy + 4], [13, cy + 4], [17, cy + 4]]) {
    g.put(x, y, '#2a6bf2'); g.put(x + 1, y, '#2a6bf2');
  }
  poly(g, [[12, cy + 7], [10, cy + 11], [16, cy + 7]], '#f0b020');
  eye(g, 18, cy - 5); g.ell(23, cy + 2, 1.6, 1.4, () => '#e8a818'); return g.toGrid();
}
function seal(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[8, cy + 2], [-2, cy + 1], [-4, cy + 5], [-1, cy + 6], [8, cy + 6]], '#6a7080');
  g.ell(16, cy, 11, 6, sh('#a8aebb', '#8a92a2', '#d4d8e0', cy, 6));
  g.ell(27, cy - 2, 5.5, 5, () => '#98a0b0'); g.ell(30, cy, 3.2, 2.8, () => '#e0e4ea');
  g.ell(30, cy - 1, 1.4, 1, () => NAVY);
  for (const [x, y] of [[10, cy - 3], [14, cy - 4], [18, cy - 2], [12, cy]]) g.put(x, y, '#686e7e');
  for (const dy of [-1, 1]) line(g, 31, cy + dy, 35, cy + dy * 2, '#fff');
  eye(g, 26, cy - 4); g.ell(19, cy + 6, 3, 1.6, () => '#6a7080'); return g.toGrid();
}
function manatee(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(6, cy + 1, 5, 4, () => '#7a8590'); g.ell(1, cy + 1, 3, 5, () => '#6a7580');
  g.ell(18, cy, 13, 7, sh('#a8b4be', '#8c98a4', '#c0cad2', cy, 7));
  g.ell(30, cy + 1, 5, 4.6, () => '#a0acb6'); g.ell(33, cy + 3, 3.4, 2.6, () => '#c8d0d8');
  g.put(34, cy + 2, NAVY); g.put(35, cy + 2, NAVY);
  g.ell(22, cy + 6, 4.5, 2.2, () => '#7a8590');
  for (const [x, y] of [[10, cy - 3], [15, cy - 4], [20, cy - 3], [13, cy], [24, cy - 1]]) g.put(x, y, '#6a7580');
  eye(g, 29, cy - 2); return g.toGrid();
}
function axolotl(): Grid {
  const g = new Pix(); const cy = 13;
  poly(g, [[12, cy - 3], [-6, cy - 1], [-8, cy + 2], [-5, cy + 5], [12, cy + 4]], '#ffb0c4');
  g.ell(18, cy + 1, 9, 5, sh('#ffd0dc', '#ffb0c4', '#f08aa4', cy + 1, 5));
  g.ell(27, cy, 5.5, 4.6, () => '#ffbccc');
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) line(g, 24, cy - 1 + s * 2, 21 - k * 3 + 4, cy - 1 + s * (8 + k * 1.5) - s, '#ff6a90', 1);
  for (const dy of [-3, 0, 3]) { line(g, 24, cy + dy, 20, cy + dy * 2.4 - 2, '#ff5a88'); g.put(20, cy + dy * 2.4 - 2, '#ff8aa8'); }
  g.put(24, cy + 6, '#e8708c'); g.put(16, cy + 7, '#e8708c'); line(g, 14, cy + 6, 14, cy + 9, '#e8708c'); line(g, 22, cy + 6, 22, cy + 9, '#e8708c');
  eye(g, 27, cy - 2); g.put(29, cy + 2, NAVY); g.put(30, cy + 2, NAVY); g.put(31, cy + 2, '#e8708c'); return g.toGrid();
}
function mantisshrimp(): Grid {
  const g = new Pix();
  const pts: [number, number, number][] = [[24, 12, 4], [20, 12, 4.4], [16, 12, 4.4], [12, 12, 4], [8, 12, 3.4]];
  const cols = [['#ff4a4a', '#2ad060'], ['#2a8aff', '#ffd830'], ['#ff4a4a', '#2ad060'], ['#2a8aff', '#ff9a30'], ['#ffd830', '#2ad060']];
  pts.forEach(([x, y, r], i) => g.ell(x, y, r, r + 1, (_a, b) => (b < y ? cols[i][0] : cols[i][1])));
  poly(g, [[5, 12], [-1, 8], [-2, 12], [-1, 16]], '#2ad060');
  line(g, 28, 10, 33, 13, '#ff4a4a', 2); g.ell(34, 14, 2.6, 2.2, () => '#ffd830');
  line(g, 28, 7, 32, 2, '#2a8aff'); line(g, 28, 8, 34, 5, '#2a8aff');
  for (let i = 0; i < 4; i++) line(g, 22 - i * 4, 17, 21 - i * 4, 21, '#2ad060');
  g.ell(27, 7, 1.8, 1.8, () => '#ff4a4a'); g.put(27, 7, '#fff'); g.ell(31, 8, 1.4, 1.4, () => '#ff4a4a'); return g.toGrid();
}
function humpback(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[6, cy + 1], [-5, cy - 8], [-2, cy], [-6, cy + 9], [5, cy + 7]], '#34507a');
  g.ell(24, cy, 20, 8, sh('#3e5a88', '#4c6a98', '#e4ecf4', cy, 8));
  for (let x = 22; x < 40; x += 3) line(g, x, cy + 4, x - 2, cy + 7, '#c0d0e4');
  for (const [x, y] of [[30, cy + 3], [34, cy + 2], [36, cy - 4], [32, cy - 5]]) { g.put(x, y, '#98acc8'); g.put(x + 1, y, '#98acc8'); }
  poly(g, [[13, cy - 7], [11, cy - 11], [18, cy - 7]], '#34507a');
  poly(g, [[22, cy + 6], [28, cy + 16], [32, cy + 14], [28, cy + 6]], '#3e5a88');
  eye(g, 36, cy - 1); g.put(38, cy + 3, NAVY); g.put(39, cy + 3, NAVY); return g.toGrid();
}

// ---------------------------------------------------------------- round four
function neontetra(): Grid {
  const g = new Pix(); const cy = 9; tail(g, 4, cy, 4, '#d8e8f0', true);
  g.ell(13, cy, 9, 4.8, (x, y) => (y > cy + 0.5 && x < 14 ? '#ff3a4a' : y > cy + 0.5 ? '#f4f8ff' : '#4a6a8a'));
  for (let x = 6; x < 21; x++) { if (g.has(x, cy - 1)) g.put(x, cy - 1, '#38f0ff'); if (g.has(x, cy)) g.put(x, cy, '#2ac0ff'); }
  finTop(g, 11, cy - 5, 5, 2, '#9ab8d0'); eye(g, 18, cy - 4); return g.toGrid();
}
function seasnail(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(14, cy + 7, 12, 2.8, sh('#f4d8b0', '#e8c090', '#c89a68', cy + 7, 2.8));
  g.ell(12, cy - 2, 8.5, 8.5, (x, y) => {
    const a = Math.atan2(y - (cy - 2), x - 12); const r = Math.hypot(x - 12, y - (cy - 2));
    return Math.floor((a / Math.PI) * 2 + r * 0.55) % 2 ? '#fff0d0' : '#ff9a5a';
  });
  g.ell(26, cy + 5, 3, 3.2, () => '#e8c090'); line(g, 26, cy + 3, 25, cy - 2, '#e8c090'); line(g, 28, cy + 3, 30, cy - 2, '#e8c090');
  g.put(25, cy - 3, NAVY); g.put(30, cy - 3, NAVY); g.put(27, cy + 6, NAVY); return g.toGrid();
}
function cuttlefish(): Grid {
  const g = new Pix(); const cy = 11;
  g.ell(14, cy, 11, 6.5, sh('#b89ad0', '#9a78bc', '#6e4f94', cy, 6.5));
  for (let x = 4; x < 25; x++) { g.put(x, cy - 7 + (x % 2), '#d8c0ec'); g.put(x, cy + 7 - (x % 2), '#d8c0ec'); }
  for (const [x, y] of [[8, cy - 2], [12, cy - 3], [16, cy - 1], [11, cy + 1], [19, cy - 3], [15, cy + 3]]) { g.put(x, y, '#f4e8ff'); g.put(x + 1, y, '#f4e8ff'); }
  for (let i = 0; i < 5; i++) line(g, 24, cy - 3 + i * 1.5, 31 + (i % 2) * 2, cy - 4 + i * 2, '#8a68ac');
  eye(g, 21, cy - 3, true); return g.toGrid();
}
function trumpetfish(): Grid {
  const g = new Pix(); const cy = 8; tail(g, 2, cy, 4, '#f0b020');
  g.ell(18, cy, 16, 3.4, sh('#d8e870', '#b8cf40', '#8aa020', cy, 3.4));
  for (let x = 8; x < 32; x += 5) { g.put(x, cy - 2, '#6a8010'); g.put(x, cy - 1, '#6a8010'); }
  line(g, 33, cy, 41, cy, '#98b030', 2); g.ell(42, cy, 1.4, 1.4, () => '#e8f090');
  finTop(g, 14, cy - 3, 8, 2, '#f0b020'); poly(g, [[16, cy + 3], [14, cy + 6], [19, cy + 3]], '#f0b020');
  eye(g, 28, cy - 2); return g.toGrid();
}
function cowfish(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 5, cy, 3, '#e8e0b0');
  for (let y = cy - 7; y <= cy + 7; y++) for (let x = 6; x <= 22; x++) {
    const cut = (x < 8 || x > 20) && (y < cy - 5 || y > cy + 5);
    if (!cut) g.put(x, y, y < cy - 3 ? '#fffbe8' : y > cy + 4 ? '#e8e0b8' : '#f8f2d0');
  }
  for (const [x, y] of [[9, cy - 4], [13, cy - 3], [17, cy - 4], [11, cy], [15, cy + 1], [19, cy], [9, cy + 4], [13, cy + 4], [17, cy + 4]]) {
    g.put(x, y, '#2a9ae8'); g.put(x + 1, y, '#2a9ae8');
  }
  poly(g, [[19, cy - 7], [21, cy - 11], [22, cy - 6]], '#e8e0b0'); poly(g, [[12, cy + 7], [10, cy + 11], [16, cy + 7]], '#e8e0b0');
  eye(g, 18, cy - 5); g.ell(23, cy + 2, 1.6, 1.4, () => '#c8b878'); return g.toGrid();
}
function blobfish(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[4, cy - 2], [-1, cy - 5], [-2, cy + 2], [4, cy + 4]], '#f0a8b0');
  g.ell(14, cy, 12, 9, sh('#ffd0d4', '#f8b4bc', '#e898a4', cy, 9));
  g.ell(26, cy + 3, 5, 5.5, () => '#f4a8b2');
  g.put(25, cy + 1, '#c8707e'); g.put(28, cy + 1, '#c8707e');
  g.put(19, cy + 8, NAVY); for (let x = 20; x < 27; x++) g.put(x, cy + 7, NAVY); g.put(27, cy + 8, NAVY);
  eye(g, 18, cy - 3); eye(g, 24, cy - 3); return g.toGrid();
}
function walrus(): Grid {
  const g = new Pix(); const cy = 12;
  poly(g, [[8, cy + 3], [-2, cy - 1], [-4, cy + 6], [0, cy + 8], [8, cy + 7]], '#7a5a40');
  g.ell(15, cy, 12, 8.5, sh('#a07a58', '#8a6444', '#6a4a32', cy, 8.5));
  g.ell(28, cy - 1, 6, 6, () => '#98704e'); g.ell(31, cy + 2, 4.4, 3.4, () => '#d8b890');
  for (const [x, y] of [[10, cy - 3], [14, cy - 5], [18, cy - 3], [12, cy], [20, cy + 1]]) g.put(x, y, '#6a4a32');
  for (const dy of [0, 3]) line(g, 30 + dy, cy + 4, 30 + dy, cy + 10, '#fffbe8', 1);
  for (const [x, y] of [[32, cy], [34, cy + 1], [33, cy + 3]]) g.put(x, y, '#5a3a24');
  g.ell(20, cy + 7, 4, 2, () => '#6a4a32'); eye(g, 27, cy - 4); return g.toGrid();
}
function frogfish(): Grid {
  const g = new Pix(); const cy = 14;
  g.ell(14, cy, 11, 8.5, (x, y) => ((x * 7 + y * 3) % 11 < 4 ? '#e89a38' : (x + y * 5) % 9 < 3 ? '#b8601c' : '#f0b858'));
  line(g, 20, cy - 8, 24, cy - 15, '#b8601c'); line(g, 24, cy - 15, 29, cy - 13, '#b8601c');
  g.ell(30, cy - 12, 2.4, 2.4, () => '#ff5a5a'); g.put(30, cy - 12, '#fff');
  line(g, 20, cy + 1, 29, cy + 1, '#7a3a10'); g.put(29, cy + 2, '#7a3a10');
  poly(g, [[8, cy + 6], [4, cy + 11], [11, cy + 9]], '#d8802c'); poly(g, [[17, cy + 7], [15, cy + 12], [22, cy + 9]], '#d8802c');
  poly(g, [[2, cy], [-2, cy - 1], [-2, cy + 3]], '#d8802c'); eye(g, 22, cy - 4); return g.toGrid();
}
function beluga(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[6, cy], [-4, cy - 7], [-1, cy], [-4, cy + 7]], '#dce8f4');
  g.ell(20, cy, 16, 8, sh('#f8fcff', '#e8f0f8', '#b8cce0', cy, 8));
  g.ell(34, cy - 1, 6, 6.6, () => '#f2f8fc');
  g.ell(38, cy + 2, 3, 2.6, () => '#e0eaf4');
  poly(g, [[19, cy + 6], [23, cy + 12], [27, cy + 6]], '#c8d8e8');
  for (let x = 36; x < 41; x++) g.put(x, cy + 4, '#8aa0b8'); g.put(41, cy + 3, '#8aa0b8');
  eye(g, 35, cy - 2); return g.toGrid();
}
function oarfish(): Grid {
  const g = new Pix(); const cy = 8;
  poly(g, [[4, cy - 1], [-4, cy - 2], [-4, cy + 3], [4, cy + 3]], '#ff4a5a');
  g.ell(28, cy, 26, 4.2, sh('#f4f8ff', '#d4dce6', '#a8b4c4', cy, 4.2));
  for (let x = 6; x < 52; x += 2) { g.put(x, cy - 5, '#ff4a5a'); g.put(x, cy - 6 - (x % 4 === 0 ? 1 : 0), '#ff4a5a'); }
  for (let i = 0; i < 3; i++) line(g, 50 - i * 2, cy - 5, 55 + i, cy - 12 + i * 2, '#ff4a5a');
  for (let x = 12; x < 48; x += 7) for (let y = cy - 2; y < cy + 3; y += 2) g.put(x, y, '#8a98ac');
  g.ell(55, cy + 1, 2.4, 2.6, () => '#d4dce6'); g.put(57, cy + 3, NAVY); eye(g, 51, cy - 2, true); return g.toGrid();
}
// ---------------------------------------------------------------- round five
function guppy(): Grid {
  const g = new Pix(); const cy = 11;
  for (let k = 0; k < 10; k++) for (let y = -k; y <= k; y++) g.put(10 - k, cy + y, k % 3 === 0 ? '#ff5aa0' : k % 3 === 1 ? '#ff9a30' : '#38b8ff');
  g.ell(18, cy, 7, 4.6, sh('#d8f0ff', '#a8d4f0', '#7aa8d0', cy, 4.6));
  for (const [x, y] of [[16, cy], [19, cy - 1], [21, cy + 1]]) { g.put(x, y, '#ff5aa0'); g.put(x + 1, y, '#ff9a30'); }
  finTop(g, 17, cy - 5, 5, 2, '#ff9a30'); eye(g, 22, cy - 3); return g.toGrid();
}
function mudskipper(): Grid {
  const g = new Pix(); const cy = 12;
  g.ell(16, cy, 11, 5, sh('#a8a070', '#8a8458', '#6a6440', cy, 5));
  for (let x = 9; x < 20; x++) { g.put(x, cy - 6 - (x % 3 === 0 ? 1 : 0), '#6a9ad0'); g.put(x, cy - 5, '#7a7448'); }
  for (const [x, y] of [[10, cy - 1], [14, cy], [18, cy - 2], [12, cy + 2], [16, cy + 2]]) g.put(x, y, '#38b8e8');
  poly(g, [[4, cy], [-2, cy - 3], [-2, cy + 3]], '#7a7448');
  line(g, 22, cy + 4, 24, cy + 8, '#8a8458', 2); line(g, 24, cy + 8, 27, cy + 8, '#8a8458', 2);
  g.ell(25, cy - 7, 1.4, 1.4, () => '#ffe9a0'); g.ell(21, cy - 7, 1.4, 1.4, () => '#ffe9a0'); g.put(25, cy - 7, NAVY); g.put(21, cy - 7, NAVY);
  g.ell(26, cy + 1, 2.6, 2.4, () => '#8a8458'); return g.toGrid();
}
function salmon(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 6, '#8a7a88', true);
  g.ell(17, cy, 13, 6.2, (_x, y) => (y < cy - 2 ? '#6a7a8c' : y > cy + 3 ? '#f4c0b0' : '#c8d0d8'));
  for (const [x, y] of [[9, cy - 3], [13, cy - 4], [17, cy - 3], [21, cy - 2], [11, cy - 1], [15, cy - 1], [19, cy]]) g.put(x, y, '#3a4452');
  finTop(g, 14, cy - 6, 7, 2, '#8a7a88'); poly(g, [[14, cy + 5], [11, cy + 9], [18, cy + 6]], '#f4a898');
  g.put(28, cy + 1, '#e8908c'); eye(g, 24, cy - 3); return g.toGrid();
}
function moonjelly(): Grid {
  const g = new Pix(); const cy = 8;
  g.ell(12, cy, 10, 7.5, (_x, y) => (y < cy - 3 ? '#f4faff' : y < cy + 2 ? '#d8ecfa' : '#b8d8f0'));
  for (let y = cy + 1; y < cy + 8; y++) for (let x = 2; x < 23; x++) if (g.has(x, y) && y > cy + 4) g.p.delete(`${x},${y}`);
  for (let x = 2; x < 23; x++) if (g.has(x, cy + 4)) g.put(x, cy + 4, '#b8d8f0');
  for (const [x, y] of [[8, cy - 1], [16, cy - 1], [10, cy + 2], [14, cy + 2]]) { g.ell(x, y, 1.9, 1.6, () => '#c8a0e8'); }
  for (let x = 4; x < 21; x += 2) for (let k = 0; k < 4; k++) g.put(x + (k % 2), cy + 5 + k, '#e8f4ff');
  [7, 12, 17].forEach((x, i) => { for (let k = 0; k < 8; k++) g.put(x + Math.sin(k / 1.5 + i) * 1.2, cy + 8 + k, k % 2 ? '#d8ecfa' : '#f4faff'); });
  g.put(9, cy - 4, '#fff'); g.put(10, cy - 4, '#fff'); g.put(9, cy + 3, NAVY); g.put(15, cy + 3, NAVY);
  g.outline('#6a98c4'); return g.toGrid();
}
function flyingfish(): Grid {
  const g = new Pix(); const cy = 12; poly(g, [[5, cy], [-3, cy - 4], [-1, cy], [-3, cy + 8], [5, cy + 3]], '#4a78b8');
  g.ell(16, cy, 12, 4.6, sh('#2a5aa8', '#7aa8d8', '#e8f0f8', cy, 4.6));
  poly(g, [[12, cy - 3], [17, cy - 12], [28, cy - 9], [22, cy - 3]], '#b8d8f4');
  poly(g, [[12, cy - 3], [8, cy - 9], [14, cy - 4]], '#b8d8f4');
  for (let i = 0; i < 4; i++) line(g, 14, cy - 3, 19 + i * 3, cy - 10 + (i > 2 ? 1 : 0), '#7aa8d8');
  poly(g, [[14, cy + 4], [18, cy + 9], [22, cy + 4]], '#b8d8f4'); eye(g, 24, cy - 3); return g.toGrid();
}
function discus(): Grid {
  const g = new Pix(); const cy = 13; tail(g, 5, cy, 3, '#ff9a30');
  g.ell(14, cy, 9.6, 9.6, (x, y) => ((x + (y >> 1)) % 4 < 2 ? '#ff9a30' : (x % 4 === 0 ? '#38c8d8' : '#ffc060')));
  for (let x = 8; x < 21; x += 4) for (let y = cy - 9; y < cy + 10; y++) if (g.has(x, y) && y % 3 === 0) g.put(x, y, '#d8501a');
  finTop(g, 14, cy - 9, 14, 3, '#38c8d8'); poly(g, [[8, cy + 9], [14, cy + 13], [20, cy + 9]], '#38c8d8');
  g.put(21, cy - 2, '#ff3a3a'); g.put(22, cy - 2, '#ff3a3a'); g.put(21, cy - 1, NAVY); g.put(22, cy - 1, NAVY);
  g.put(23, cy + 3, '#d8501a'); g.put(24, cy + 3, '#d8501a'); return g.toGrid();
}
function stonefish(): Grid {
  const g = new Pix(); const cy = 13;
  g.ell(14, cy, 11, 7.5, (x, y) => ((x * 5 + y * 3) % 7 < 2 ? '#7a6a58' : (x + y * 2) % 5 < 2 ? '#a89478' : '#8a7860'));
  for (let x = 6; x < 22; x += 2) poly(g, [[x, cy - 6], [x + 1, cy - 11 + (x % 4)], [x + 2, cy - 6]], '#5a4a3a');
  for (const [x, y] of [[9, cy - 2], [13, cy + 1], [18, cy - 3], [11, cy + 3]]) g.ell(x, y, 1.6, 1.4, () => '#c8b490');
  poly(g, [[3, cy], [-2, cy - 3], [-2, cy + 3]], '#6a5a48'); poly(g, [[12, cy + 6], [9, cy + 10], [17, cy + 7]], '#6a5a48');
  line(g, 20, cy + 3, 26, cy + 1, NAVY); eye(g, 21, cy - 3); return g.toGrid();
}
function sawfish(): Grid {
  const g = new Pix(); const cy = 11; tail(g, 3, cy, 5, '#7a7a68', true);
  g.ell(14, cy, 12, 5.2, sh('#8a8a76', '#a6a690', '#d8d8c8', cy, 5.2));
  poly(g, [[12, cy - 4], [15, cy - 11], [19, cy - 4]], '#7a7a68'); poly(g, [[14, cy + 4], [10, cy + 10], [19, cy + 5]], '#7a7a68');
  for (let x = 26; x < 40; x++) for (let y = cy - 1; y <= cy + 1; y++) g.put(x, y, '#c8c8b4');
  for (let x = 28; x < 40; x += 3) { g.put(x, cy - 2, '#fff'); g.put(x, cy - 3, '#fff'); g.put(x, cy + 2, '#fff'); g.put(x, cy + 3, '#fff'); }
  eye(g, 22, cy - 3); return g.toGrid();
}
function giantsquid(): Grid {
  const g = new Pix(); const cy = 14;
  poly(g, [[8, cy], [0, cy - 9], [-6, cy], [0, cy + 9]], '#a0262e');
  g.ell(16, cy, 14, 6, sh('#f08a8a', '#d8505a', '#a0262e', cy, 6));
  for (const [x, y] of [[10, cy - 2], [15, cy - 3], [20, cy - 1], [13, cy + 1], [18, cy + 2]]) g.put(x, y, '#8a1a28');
  g.ell(31, cy, 5, 5, () => '#d8505a');
  for (let i = 0; i < 6; i++) line(g, 34, cy - 3 + i * 1.2, 44 + (i % 2) * 2, cy - 5 + i * 2, '#b83a46', 1);
  line(g, 34, cy - 1, 50, cy - 9, '#b83a46'); g.ell(52, cy - 10, 2.2, 1.8, () => '#f08a8a');
  line(g, 34, cy + 1, 50, cy + 9, '#b83a46'); g.ell(52, cy + 10, 2.2, 1.8, () => '#f08a8a');
  g.ell(30, cy - 1, 3.2, 3.2, () => '#fff8d0'); g.put(30, cy - 1, NAVY); g.put(31, cy - 1, NAVY); g.put(30, cy, NAVY); g.put(31, cy, NAVY);
  return g.toGrid();
}

export const FISH_ART: Record<string, () => Grid> = {
  clownfish: clown,
  bluetang: () => tang('#2a6bf2', '#6f9bff', '#1b46a8', '#ffd34d'),
  sunnytang: yellowTang,
  angelfish: angel,
  crab,
  puffer,
  lionfish: lion,
  seahorse,
  eel,
  jelly,
  turtle,
  octopus,
  stingray: ray,
  swordfish: sword,
  dolphin,
  reefshark: () => shark(),
  hammerhead: () => shark('#8a8f9c', '#646a7c', true, false, 22),
  manta,
  whaleshark: () => shark('#4a78a8', '#2f5580', false, true, 34, 9),
  angler,
  goldfish,
  betta,
  zebrafish,
  tuna,
  koi,
  piranha,
  urchin,
  shrimp,
  lobster,
  flounder,
  barracuda,
  penguin,
  otter,
  nautilus,
  nudibranch,
  sunfish,
  narwhal,
  orca,
  bluewhale,
  seadragon,
  parrotfish,
  hermitcrab,
  starfish,
  boxfish,
  seal,
  manatee,
  axolotl,
  mantisshrimp,
  greatwhite: () => shark('#9aa6b4', '#6f7c8c', false, false, 28, 8),
  humpback,
  neontetra, seasnail, cuttlefish, trumpetfish, cowfish, blobfish, walrus, frogfish, beluga, oarfish,
  guppy, mudskipper, salmon, moonjelly, flyingfish, discus, stonefish, sawfish,
  tigershark: () => shark('#8a9aa8', '#5a6e82', false, false, 30, 8, true),
  giantsquid,
};

// --------------------------------------------------------------- decor

function dRock(): Grid {
  const g = new Pix();
  g.ell(9, 9, 8, 5, sh('#b8c0d0', '#8a94a8', '#5f6a80', 9, 5)); g.ell(18, 11, 5, 3.5, sh('#a8b0c4', '#7a8498', '#566078', 11, 3.5));
  g.put(6, 7, '#e8eef8'); g.put(7, 7, '#e8eef8'); return g.toGrid();
}
function dWeed(): Grid {
  const g = new Pix();
  for (const [x, h, ph] of [[4, 26, 0], [9, 32, 2], [14, 22, 4]]) {
    for (let y = 0; y < h; y++) {
      const xx = x + Math.sin((y + ph) / 4) * 2;
      g.put(xx, -y, '#1e8c5a'); g.put(xx + 1, -y, '#3fc47a'); if (y < h - 3) g.put(xx + 2, -y, '#1e8c5a');
    }
  }
  return g.toGrid();
}
function dStar(): Grid {
  const g = new Pix();
  for (let a = 0; a < 5; a++) {
    const r = ((-90 + a * 72) * Math.PI) / 180; line(g, 8, 8, 8 + Math.cos(r) * 9, 8 + Math.sin(r) * 9, '#ff9a62', 3);
  }
  g.ell(9, 9, 3, 3, () => '#ffc08a');
  for (let a = 0; a < 5; a++) {
    const r = ((-90 + a * 72) * Math.PI) / 180; g.put(8 + Math.cos(r) * 6, 8 + Math.sin(r) * 6, '#fff2d0');
  }
  return g.toGrid();
}
function dShell(): Grid {
  const g = new Pix();
  g.ell(8, 8, 7, 6, sh('#ffe8f0', '#ffc0d8', '#e890b0', 8, 6));
  for (let x = 3; x < 14; x += 2) line(g, 8, 13, x, 3, '#e890b0');
  g.ell(8, 14, 5, 2, () => '#ffd0e0'); return g.toGrid();
}
function dCoral(): Grid {
  const g = new Pix();
  const br = (x: number, y: number, l: number, a: number, d: number): void => {
    if (d === 0 || l < 2) return;
    const x2 = x + Math.sin(a) * l, y2 = y - Math.cos(a) * l;
    line(g, x, y, x2, y2, '#ff6f91', 2); g.put(x2, y2, '#ffa3b8');
    br(x2, y2, l * 0.72, a - 0.6, d - 1); br(x2, y2, l * 0.72, a + 0.6, d - 1);
  };
  br(14, 26, 10, 0, 4); g.outline('#241a4a'); return g.toGrid();
}
function dAnemone(): Grid {
  const g = new Pix(); g.ell(12, 14, 8, 4, () => '#8a5cf0');
  for (let i = 0; i < 14; i++) {
    const tx = 12 + (i - 6.5) * 2 + Math.sin(i) * 1.2, ty = 3 + Math.abs(i - 6.5) * 0.8;
    line(g, 12 + (i - 6.5) * 1.2, 13, tx, ty, i % 2 ? '#ff7ac0' : '#ffb0e0'); g.put(tx, ty, '#fff');
  }
  g.outline('#241a4a'); return g.toGrid();
}
function dChest(): Grid {
  const g = new Pix();
  for (let y = 0; y < 6; y++) for (let x = 0; x < 20; x++) g.put(x, y, y < 4 ? '#c27a3a' : '#a8642c');
  for (let y = 6; y < 15; y++) for (let x = 0; x < 20; x++) g.put(x, y, '#8a4d1f');
  for (const x of [3, 16]) for (let y = 0; y < 15; y++) g.put(x, y, '#ffd34d');
  for (let x = 0; x < 20; x++) { g.put(x, 5, '#ffd34d'); g.put(x, 6, '#ffd34d'); }
  g.put(9, 7, NAVY); g.put(10, 7, NAVY); g.put(9, 8, '#ffd34d'); g.put(10, 8, '#ffd34d');
  for (let i = 0; i < 4; i++) { g.put(4 + i * 4, -1, '#fff2f7'); g.put(5 + i * 4, -2, '#ffd6e6'); g.put(5 + i * 4, -1, '#fff2f7'); }
  return g.toGrid();
}
function dShip(): Grid {
  const g = new Pix();
  poly(g, [[0, 10], [40, 10], [34, 22], [6, 22]], '#8a5a2a'); poly(g, [[0, 10], [40, 10], [38, 13], [2, 13]], '#a8742a');
  for (let x = 6; x < 36; x += 6) g.ell(x, 17, 1.5, 1.5, () => '#2a1a14');
  line(g, 20, 10, 20, -8, '#6b4a1a', 2); line(g, 20, -4, 6, 6, '#6b4a1a');
  poly(g, [[21, -6], [34, 2], [21, 8]], '#d8c8a8'); poly(g, [[19, -2], [8, 4], [19, 8]], '#c8b898');
  poly(g, [[20, -8], [26, -6], [20, -4]], '#e8403f');
  g.put(30, 20, '#2e9e5a'); g.put(12, 24, '#2e9e5a'); return g.toGrid();
}
function dCastle(): Grid {
  const g = new Pix(); const st = (x: number, y: number): string => ((Math.trunc(x / 4) + Math.trunc(y / 4)) % 2 ? '#b79bff' : '#9a7cf0');
  for (const x0 of [0, 26]) {
    for (let y = 0; y < 28; y++) for (let x = x0; x < x0 + 9; x++) g.put(x, y, st(x, y));
    for (let x = x0; x < x0 + 9; x += 3) for (const y of [-2, -1]) g.put(x, y, '#b79bff');
  }
  for (let y = 8; y < 28; y++) for (let x = 9; x < 26; x++) g.put(x, y, st(x, y));
  for (let x = 9; x < 26; x += 4) for (const y of [6, 7]) { g.put(x, y, '#b79bff'); g.put(x + 1, y, '#b79bff'); }
  for (let y = 18; y < 28; y++) for (let x = 15; x < 21; x++) g.put(x, y, '#2a1a5a');
  g.ell(18, 18, 3, 3, () => '#2a1a5a');
  for (const x0 of [3, 29]) for (const y of [6, 7, 8]) g.put(x0, y, '#2a1a5a');
  poly(g, [[17, 6], [17, -4], [25, -1], [17, 2]], '#ff6f91'); line(g, 17, 6, 17, -5, '#6b4a1a');
  g.outline('#241a4a'); return g.toGrid();
}
function dArch(): Grid {
  const g = new Pix(); const c = (x: number, y: number): string => ((x + y) % 5 ? '#ff6f91' : '#ffa3b8');
  for (const x0 of [0, 22]) for (let y = 0; y < 26; y++) for (let x = x0; x < x0 + 7; x++) g.put(x, y, c(x, y));
  for (let y = 0; y < 9; y++) for (let x = 0; x < 29; x++) {
    const d = Math.hypot(x - 14, y - 9);
    if ((d > 5 && d <= 14) || y < 3) g.put(x, y, c(x, y));
  }
  for (const [x, y] of [[3, -2], [25, -2], [14, -5]]) g.put(x, y, '#ffa3b8');
  g.outline('#241a4a'); return g.toGrid();
}
export const DECOR_ART: Record<string, () => Grid> = {
  rock: dRock, weed_0: dWeed, star: dStar, shell: dShell, coral: dCoral,
  anemone: dAnemone, chest: dChest, arch: dArch, ship: dShip, castle: dCastle,
};
