// All art is generated in code as pixel grids, so the game has no image assets.
// Every sprite is drawn at native low-res and scaled up with nearest-neighbor
// filtering, which gives the chunky 90s look.
import type Phaser from 'phaser';
import { COLORS, DECOR, SHAPES, ALL_SPECIES, TILE_W, H, type Pal, type Species } from './data';
import { DECOR_ART, FISH_ART } from './fishart';

type Col = string | null;

const OUTLINE = '#14243d';

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [r, g, b].map((v) => c(v).toString(16).padStart(2, '0')).join('');
}
export function shade(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * f, g * f, b * f);
}
export function lighten(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}
function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
// deterministic pseudo random in [0,1)
function rnd(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export class Grid {
  c: Col[];
  constructor(public w: number, public h: number) {
    this.c = new Array<Col>(w * h).fill(null);
  }
  set(x: number, y: number, col: Col): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.c[y * this.w + x] = col;
  }
  get(x: number, y: number): Col {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.c[y * this.w + x];
  }
  rect(x0: number, y0: number, x1: number, y1: number, col: Col): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, col);
  }
  ellipse(
    cx: number, cy: number, rx: number, ry: number,
    fn: (x: number, y: number, dx: number, dy: number) => Col,
  ): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, fn(x, y, dx, dy));
      }
    }
  }
  outline(col: string): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        if (
          this.get(x - 1, y) !== null || this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null || this.get(x, y + 1) !== null
        ) add.push(y * this.w + x);
      }
    }
    for (const i of add) this.c[i] = col;
  }
  toTexture(scene: Phaser.Scene, key: string): void {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, this.w, this.h)!;
    const ctx = tex.getContext();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.c[y * this.w + x];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    tex.refresh();
  }
}

// ---------------------------------------------------------------- creatures

function fishRound(pal: Pal): Grid {
  const g = new Grid(28, 20);
  const cx = 12, cy = 10;
  g.ellipse(cx, cy, 9, 6.5, (_x, _y, _dx, dy) => (dy < -0.45 ? pal.l : dy > 0.45 ? pal.d : pal.b));
  for (let x = 20; x <= 26; x++) {
    const half = Math.min(6, (x - 19) * 1.15 + 1);
    for (let y = Math.round(cy - half); y <= Math.round(cy + half); y++) g.set(x, y, pal.f);
  }
  for (let x = 9; x <= 15; x++) {
    const top = 2 + Math.abs(x - 12) * 1.3;
    for (let y = Math.ceil(top); y <= 4; y++) g.set(x, y, pal.f);
  }
  if (pal.s) for (let y = 4; y <= 16; y++) for (let x = 13; x <= 14; x++) if (g.get(x, y) && g.get(x, y) !== pal.f) g.set(x, y, pal.s);
  for (let y = 8; y <= 12; y++) g.set(9, y, shade(pal.d, 0.8));
  g.rect(6, 8, 7, 9, '#ffffff');
  g.set(6, 9, '#14243d');
  g.set(3, 11, '#7a2a2a');
  g.outline(OUTLINE);
  return g;
}

function fishLong(pal: Pal): Grid {
  const g = new Grid(40, 18);
  const cx = 16, cy = 9;
  g.ellipse(cx, cy, 14, 4.8, (x, _y, _dx, dy) => {
    if (pal.s && x > 9 && Math.floor(x / 3) % 3 === 0) return pal.s;
    return dy < -0.4 ? pal.l : dy > 0.4 ? pal.d : pal.b;
  });
  for (let x = 29; x <= 37; x++) {
    const half = Math.min(5, (x - 28) * 0.9 + 0.5);
    for (let y = Math.round(cy - half); y <= Math.round(cy + half); y++) g.set(x, y, pal.f);
  }
  for (let x = 10; x <= 22; x++) {
    const h = Math.max(1, 3 - Math.floor(Math.abs(x - 16) / 4));
    for (let y = 4 - h; y <= 4; y++) if (!g.get(x, y)) g.set(x, y, pal.f);
  }
  g.rect(5, 8, 6, 9, '#ffffff');
  g.set(5, 9, '#14243d');
  g.set(3, 10, '#7a2a2a');
  g.outline(OUTLINE);
  return g;
}

export function speciesGrid(s: Species): Grid {
  if (s.art === 'round' && s.pal) return fishRound(s.pal);
  if (s.art === 'long' && s.pal) return fishLong(s.pal);
  const make = FISH_ART[s.art];
  if (!make) throw new Error(`no art for ${s.id}`);
  return make();
}

// ------------------------------------------------------------------ objects

function subGrid(): Grid {
  const g = new Grid(72, 44);
  const body = '#ffc534', lo = '#e8932a', hi = '#ffe56b', metal = '#8a96a8', trim = '#ff8f3a';
  // tail fin + propeller
  for (let x = 3; x <= 12; x++) for (let y = Math.round(14 + (x - 3) * 0.6); y <= 26; y++) g.set(x, y, trim);
  g.rect(3, 22, 4, 33, metal);
  g.rect(1, 20, 2, 24, '#c8d3e8');
  g.rect(1, 31, 2, 35, '#c8d3e8');
  // hull with a lit top, orange belly and a trim stripe
  g.ellipse(34, 26, 26, 12, (_x, _y, _dx, dy) => (dy < -0.5 ? hi : dy > 0.45 ? lo : body));
  for (let x = 12; x <= 56; x++) if (g.get(x, 29)) g.set(x, 29, trim);
  // tower, periscope, lamp
  g.rect(28, 10, 42, 17, body);
  g.rect(28, 10, 42, 11, hi);
  g.rect(28, 16, 42, 17, trim);
  g.rect(35, 3, 36, 10, metal);
  g.rect(35, 3, 42, 4, metal);
  g.rect(41, 2, 44, 5, '#fff6b8');
  // nozzle housing
  g.rect(30, 36, 37, 38, metal);
  // portholes
  for (const px of [15, 23, 31]) {
    g.ellipse(px, 26, 3, 3, () => metal);
    g.ellipse(px, 26, 2, 2, (_x, y) => (y < 26 ? '#ffffff' : '#bfeaff'));
  }
  g.ellipse(46, 26, 6.5, 6.5, () => metal);
  g.ellipse(46, 26, 4.6, 4.6, () => '#ffffff');
  g.rect(47, 26, 48, 27, '#14243d');
  g.outline(OUTLINE);
  return g;
}

function pearlGrid(): Grid {
  const g = new Grid(11, 11);
  g.ellipse(5, 5, 4.2, 4.2, (_x, _y, dx, dy) => (dx + dy > 0.7 ? '#e9b8d0' : dx + dy > 0.2 ? '#f7dbe8' : '#fff6fa'));
  g.set(3, 3, '#ffffff');
  g.set(4, 3, '#ffffff');
  g.set(3, 4, '#ffffff');
  g.set(3, 5, '#ffffff');
  g.set(7, 7, '#e9a6c4');
  g.outline(OUTLINE);
  return g;
}

function ringGrid(size: number, ring: string, fill: string, hi = true): Grid {
  const g = new Grid(size, size);
  const c = (size - 1) / 2;
  const r = size / 2 - 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d <= r - 1.3) g.set(x, y, fill);
      else if (d <= r + 0.4) g.set(x, y, ring);
    }
  }
  if (hi) {
    for (let a = 200; a <= 255; a += 5) {
      const rad = (a * Math.PI) / 180;
      g.set(c + Math.cos(rad) * (r - 4.2), c + Math.sin(rad) * (r - 4.2), '#ffffff');
      g.set(c + Math.cos(rad) * (r - 5.2), c + Math.sin(rad) * (r - 5.2), '#ffffff');
    }
    g.set(c + r * 0.45, c + r * 0.5, 'rgba(255,255,255,0.8)');
    g.set(c + r * 0.55, c + r * 0.4, 'rgba(255,255,255,0.8)');
  }
  return g;
}

function gemGrid(color: string): Grid {
  const g = new Grid(36, 36);
  g.ellipse(17.5, 17.5, 16, 16, (_x, _y, dx, dy) => {
    const t = dx * 0.6 + dy * 0.8;
    return t > 0.45 ? shade(color, 0.72) : t < -0.5 ? lighten(color, 0.35) : color;
  });
  g.ellipse(11, 10, 4, 3, () => lighten(color, 0.7));
  g.set(21, 8, '#ffffff');
  g.outline(OUTLINE);
  return g;
}

function shapeGrid(name: string): Grid {
  const g = new Grid(30, 30);
  const c = 14.5;
  const shadeAt = (x: number, y: number): string => {
    const t = x - c + (y - c);
    return t > 10 ? '#c9d0dc' : t < -10 ? '#ffffff' : '#e9edf4';
  };
  for (let y = 0; y < 30; y++) {
    for (let x = 0; x < 30; x++) {
      const dx = x - c, dy = y - c;
      let inside = false;
      switch (name) {
        case 'circle': inside = Math.hypot(dx, dy) <= 12; break;
        case 'square':
          inside = x >= 3 && x <= 26 && y >= 3 && y <= 26 &&
            Math.min(x - 3, 26 - x) + Math.min(y - 3, 26 - y) >= 2;
          break;
        case 'triangle': {
          if (y >= 3 && y <= 25) inside = Math.abs(dx) <= ((y - 3) / 22) * 13;
          break;
        }
        case 'star': {
          // classic 5-point star: point-in-polygon against alternating outer/inner vertices
          const pts: [number, number][] = [];
          for (let k = 0; k < 10; k++) {
            const a = -Math.PI / 2 + (k * Math.PI) / 5;
            const rad = k % 2 === 0 ? 14 : 6;
            pts.push([c + Math.cos(a) * rad, c + 1 + Math.sin(a) * rad]);
          }
          let inPoly = false;
          for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
            const [xi, yi] = pts[a];
            const [xj, yj] = pts[b];
            // eslint-disable-next-line max-depth -- TODO: known debt, refactor
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inPoly = !inPoly;
          }
          inside = inPoly;
          break;
        }
        case 'heart': {
          const nx = dx / 11;
          const ny = (c + 1 - y) / 11;
          inside = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * Math.pow(ny, 3) <= 0;
          break;
        }
        case 'diamond': inside = Math.abs(dx) / 12 + Math.abs(dy) / 13 <= 1; break;
      }
      if (inside) g.set(x, y, shadeAt(x, y));
    }
  }
  g.outline(OUTLINE);
  return g;
}

function sparkGrid(): Grid {
  const g = new Grid(9, 9);
  for (let i = 0; i < 9; i++) {
    g.set(4, i, '#fff3a0');
    g.set(i, 4, '#fff3a0');
  }
  g.rect(3, 3, 5, 5, '#ffffff');
  return g;
}

function arrowGrid(): Grid {
  const g = new Grid(11, 8);
  for (let y = 0; y < 6; y++) g.rect(y, y, 10 - y, y, '#ffe14a');
  g.outline(OUTLINE);
  return g;
}

function speakerGrid(on: boolean): Grid {
  const g = new Grid(16, 12);
  g.rect(2, 4, 4, 7, '#ffffff');
  for (let i = 0; i < 4; i++) g.rect(5 + i, 4 - i, 5 + i, 7 + i, '#ffffff');
  if (on) {
    for (const r of [3, 5]) for (let a = -50; a <= 50; a += 10) {
      const rad = (a * Math.PI) / 180;
      g.set(9 + Math.cos(rad) * r, 5.5 + Math.sin(rad) * r * 1.3, '#bfeaff');
    }
  } else {
    for (let i = 0; i < 5; i++) {
      g.set(10 + i, 3 + i, '#ff5a5a');
      g.set(14 - i, 3 + i, '#ff5a5a');
    }
  }
  g.outline(OUTLINE);
  return g;
}

/** Speech bubble with a play arrow: "say it again" (distinct from the speaker = sound on/off). */
function sayGrid(): Grid {
  const g = new Grid(14, 12);
  g.rect(1, 1, 12, 8, '#ffffff');
  g.rect(0, 2, 0, 7, '#ffffff');
  g.rect(13, 2, 13, 7, '#ffffff');
  g.rect(3, 9, 5, 9, '#ffffff');
  g.rect(3, 10, 4, 10, '#ffffff');
  g.set(3, 11, '#ffffff');
  for (let i = 0; i < 4; i++) g.rect(5 + i, 2 + i, 5 + i, 7 - i, '#2b6cb0');
  g.outline(OUTLINE);
  return g;
}

function bookGrid(): Grid {
  const g = new Grid(16, 14);
  g.rect(0, 0, 14, 12, '#2a6bf2');
  g.rect(0, 0, 14, 1, '#6f9bff');
  g.rect(0, 0, 1, 12, '#1b46a8');
  g.rect(2, 2, 14, 12, '#fff4d6');
  g.rect(2, 12, 14, 12, '#d9c9a0');
  for (const y of [4, 6, 8]) g.rect(4, y, 11, y, '#c8b890');
  g.rect(8, 2, 8, 11, '#e8d8b0');
  g.set(5, 1, '#ffd34d');
  g.outline(OUTLINE);
  return g;
}

function emoteGrid(kind: 'heart' | 'smile'): Grid {
  const g = ringGrid(19, '#e4f9ff', 'rgba(255,255,255,0.78)', false);
  if (kind === 'heart') {
    const rows = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === 'x') g.set(6 + x, 6 + y, y > 3 ? '#b8203a' : '#e8383d');
    }));
    g.set(7, 7, '#ff9a9a');
    g.set(8, 7, '#ff9a9a');
    g.set(7, 8, '#ff9a9a');
  } else {
    g.ellipse(9, 9, 5.5, 5.5, (_x, _y, dx, dy) => (dx + dy > 0.5 ? '#f0b020' : '#ffd23f'));
    for (const x of [7, 11]) { g.set(x, 7, '#14243d'); g.set(x, 8, '#14243d'); }
    for (const [x, y] of [[6, 11], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12], [12, 11]] as const) g.set(x, y, '#14243d');
    g.set(5, 10, '#ff8f8f');
    g.set(13, 10, '#ff8f8f');
  }
  return g;
}

function piggyGrid(): Grid {
  const g = new Grid(20, 16);
  g.ellipse(9, 9, 7.5, 5.5, (_x, _y, dx, dy) => (dy > 0.45 ? '#e0709a' : dx + dy < -0.3 ? '#ffc4d8' : '#ff9ec0'));
  g.rect(15, 8, 18, 11, '#ff9ec0'); // snout
  g.rect(18, 8, 18, 11, '#e0709a');
  g.set(16, 9, '#a03a64');
  g.set(16, 10, '#a03a64');
  g.rect(4, 12, 6, 14, '#e0709a'); // back leg
  g.rect(11, 12, 13, 14, '#e0709a'); // front leg
  g.rect(11, 3, 13, 5, '#e0709a'); // ear
  g.set(12, 3, '#ff9ec0');
  g.set(1, 7, '#e0709a'); // curly tail
  g.set(0, 6, '#e0709a');
  g.set(0, 5, '#e0709a');
  g.rect(6, 4, 10, 4, '#a03a64'); // coin slot
  g.set(14, 7, '#14243d'); // eye
  g.outline(OUTLINE);
  return g;
}

function foodJarGrid(): Grid {
  const g = new Grid(14, 16);
  g.rect(2, 0, 11, 3, '#e8383d');
  g.rect(2, 0, 11, 0, '#ff8a80');
  g.rect(1, 4, 12, 14, '#bfeaff');
  g.rect(1, 4, 2, 14, '#e9fbff');
  g.rect(3, 9, 11, 14, '#ff8f3a');
  for (const [x, y] of [[4, 10], [7, 12], [9, 10], [5, 13], [10, 13]] as const) g.set(x, y, '#ffd23f');
  g.rect(4, 5, 10, 7, '#fff4d6');
  for (const x of [5, 7, 9]) g.set(x, 6, '#e8383d');
  g.outline(OUTLINE);
  return g;
}

function foodGrid(): Grid {
  const g = new Grid(4, 4);
  g.rect(0, 0, 2, 2, '#ffb03f');
  g.set(0, 0, '#ffe08a');
  g.set(2, 2, '#c8601a');
  return g;
}

// ------------------------------------------------------------------ backdrops

// eslint-disable-next-line complexity -- TODO: known debt, refactor
function waterGrid(top: string, bottom: string, rays: boolean): Grid {
  const g = new Grid(TILE_W, H);
  const bands = 12;
  const bandH = H / bands;
  const col = (b: number) => mix(top, bottom, b / (bands - 1));
  for (let y = 0; y < H; y++) {
    const b = Math.min(bands - 1, Math.floor(y / bandH));
    const frac = y - b * bandH;
    for (let x = 0; x < TILE_W; x++) {
      let c = col(b);
      // checkerboard dither across each band edge, 4px tall
      if (b > 0 && frac < 2 && (x + y) % 2 === 0) c = col(b - 1);
      else if (b < bands - 1 && frac > bandH - 2 && (x + y) % 2 === 1) c = col(b + 1);
      g.set(x, y, c);
    }
  }
  if (rays) {
    for (let r = 0; r < 6; r++) {
      const x0 = 10 + r * 52 + (r % 2) * 16;
      const w = 14 + (r % 3) * 8;
      for (let y = 0; y < H * 0.9; y++) {
        const fade = 1 - y / (H * 0.9);
        const sx = Math.round(x0 + y * 0.3);
        for (let x = sx; x < sx + w; x++) {
          // eslint-disable-next-line max-depth -- TODO: known debt, refactor
          if ((x + y) % 2 === 0 && rnd(x * 7 + y) < fade * 0.95) {
            const c = g.get(x, y);
            // eslint-disable-next-line max-depth -- TODO: known debt, refactor
            if (c) g.set(x, y, lighten(c, 0.14));
          }
        }
      }
    }
  }
  // surface shimmer
  for (let x = 0; x < TILE_W; x++) {
    const edge = 4 + Math.round(Math.sin(x * 0.16) * 1.6 + Math.sin(x * 0.07) * 1.2);
    for (let y = 0; y < edge; y++) {
      const c = g.get(x, y);
      if (c) g.set(x, y, lighten(c, 0.3));
    }
  }
  // two layers of rolling hills, each darker and nearer than the last
  const layers: [number, number, number, number, number][] = [
    [150, 8, 23, 1.2, 0.8],
    [168, 9, 17, 3.0, 0.64],
  ];
  for (const [y0, amp, per, ph, f] of layers) {
    for (let x = 0; x < TILE_W; x++) {
      const h = Math.round(y0 - amp * Math.sin(x / per + ph) - amp * 0.5 * Math.sin(x / (per * 0.37) + ph * 2));
      for (let y = h; y < H; y++) {
        const c = g.get(x, y);
        if (c) g.set(x, y, shade(c, y === h ? f + 0.12 : f));
      }
    }
  }
  // kelp: far (soft) and near (bolder, with highlights and side leaves)
  const kelp = (x0: number, h: number, dark: string, light: string, sway: number, mixAmt: number) => {
    for (let k = 0; k < h; k++) {
      const y = H - 1 - k;
      const off = Math.round(Math.sin((k + x0) / 5) * 2 * sway);
      const wdt = k > 2 ? 3 : 2;
      for (let i = 0; i < wdt; i++) {
        const c = g.get(x0 + off + i, y);
        if (c) g.set(x0 + off + i, y, mix(c, i === 0 && k % 2 === 0 ? light : dark, mixAmt));
      }
      if (k % 11 === 6) {
        for (let i = 0; i < 3; i++) {
          const a = g.get(x0 + off + wdt + i, y);
          if (a) g.set(x0 + off + wdt + i, y, mix(a, dark, mixAmt));
          const b2 = g.get(x0 + off - 1 - i, y - 4);
          if (b2) g.set(x0 + off - 1 - i, y - 4, mix(b2, dark, mixAmt));
        }
      }
    }
  };
  for (const [x, h] of [[18, 110], [34, 78], [262, 100], [290, 130], [306, 72]] as const) kelp(x, h, '#0f6e6a', '#2fa58f', 1, 0.7);
  for (const [x, h] of [[8, 58], [48, 46], [240, 52], [276, 64]] as const) kelp(x, h, '#12806f', '#4cc79a', 1.2, 0.8);
  return g;
}

function sandGrid(): Grid {
  const g = new Grid(TILE_W, 44);
  for (let x = 0; x < TILE_W; x++) {
    const y0 = 8 + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19) * 1.5);
    for (let y = y0; y < 44; y++) {
      const r = rnd(x * 91 + y * 17);
      const depth = y - y0;
      let c = depth < 6 ? '#e9c37a' : depth < 16 ? '#d9a85f' : '#b98448';
      if (r < 0.1) c = depth < 6 ? '#cfae5c' : '#a77540';
      else if (r > 0.94) c = depth < 6 ? '#f6dd9b' : '#e9c37a';
      if (y === y0) c = '#f6dd9b';
      g.set(x, y, c);
    }
  }
  return g;
}

function shopGrid(): Grid {
  const g = new Grid(TILE_W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const plank = Math.floor(x / 20);
      let c = plank % 2 ? '#6b3f1d' : '#74441f';
      if (x % 20 === 0) c = '#4a2a12';
      const grain = Math.sin(y * 0.35 + plank * 3.1 + Math.sin(x * 0.4) * 1.5);
      if (grain > 0.82) c = '#7f4d27';
      g.set(x, y, c);
    }
  }
  for (const y of [100, 172]) {
    g.rect(0, y, TILE_W, y + 1, '#e0aa6a');
    g.rect(0, y + 2, TILE_W, y + 6, '#c28a4a');
    g.rect(0, y + 7, TILE_W, y + 8, '#7a4a1e');
    g.rect(0, y + 9, TILE_W, y + 12, '#4a2a12');
  }
  g.rect(0, 198, TILE_W, H, '#3a2210');
  g.rect(0, 198, TILE_W, 200, '#e0aa6a');
  g.rect(0, 201, TILE_W, 204, '#c28a4a');
  return g;
}

// ---------------------------------------------------------------- bitmap font

const FONT: Record<string, string> = {
  '0': '01110,10001,10011,10101,11001,10001,01110',
  '1': '00100,01100,00100,00100,00100,00100,01110',
  '2': '01110,10001,00001,00010,00100,01000,11111',
  '3': '11110,00001,00001,01110,00001,00001,11110',
  '4': '00010,00110,01010,10010,11111,00010,00010',
  '5': '11111,10000,11110,00001,00001,10001,01110',
  '6': '00110,01000,10000,11110,10001,10001,01110',
  '7': '11111,00001,00010,00100,01000,01000,01000',
  '8': '01110,10001,10001,01110,10001,10001,01110',
  '9': '01110,10001,10001,01111,00001,00010,01100',
  A: '01110,10001,10001,11111,10001,10001,10001',
  B: '11110,10001,10001,11110,10001,10001,11110',
  C: '01110,10001,10000,10000,10000,10001,01110',
  D: '11100,10010,10001,10001,10001,10010,11100',
  E: '11111,10000,10000,11110,10000,10000,11111',
  F: '11111,10000,10000,11110,10000,10000,10000',
  G: '01110,10001,10000,10111,10001,10001,01111',
  H: '10001,10001,10001,11111,10001,10001,10001',
  I: '01110,00100,00100,00100,00100,00100,01110',
  J: '00111,00010,00010,00010,00010,10010,01100',
  K: '10001,10010,10100,11000,10100,10010,10001',
  L: '10000,10000,10000,10000,10000,10000,11111',
  M: '10001,11011,10101,10101,10001,10001,10001',
  N: '10001,10001,11001,10101,10011,10001,10001',
  O: '01110,10001,10001,10001,10001,10001,01110',
  P: '11110,10001,10001,11110,10000,10000,10000',
  Q: '01110,10001,10001,10001,10101,10010,01101',
  R: '11110,10001,10001,11110,10100,10010,10001',
  S: '01111,10000,10000,01110,00001,00001,11110',
  T: '11111,00100,00100,00100,00100,00100,00100',
  U: '10001,10001,10001,10001,10001,10001,01110',
  V: '10001,10001,10001,10001,10001,01010,00100',
  W: '10001,10001,10001,10101,10101,10101,01010',
  X: '10001,10001,01010,00100,01010,10001,10001',
  Y: '10001,10001,01010,00100,00100,00100,00100',
  Z: '11111,00001,00010,00100,01000,10000,11111',
  '+': '00000,00100,00100,11111,00100,00100,00000',
  '÷': '00000,00100,00000,11111,00000,00100,00000',
  '=': '00000,00000,11111,00000,11111,00000,00000',
  '?': '01110,10001,00001,00010,00100,00000,00100',
  ',': '00000,00000,00000,00000,00110,00100,01000',
  ':': '00000,00100,00100,00000,00100,00100,00000',
  '!': '00100,00100,00100,00100,00100,00000,00100',
  '-': '00000,00000,00000,11111,00000,00000,00000',
  '/': '00001,00010,00010,00100,01000,01000,10000',
};

export const hasGlyph = (ch: string): boolean => ch in FONT;

function glyphGrid(rows: string): Grid {
  const g = new Grid(5, 7);
  rows.split(',').forEach((row, y) => {
    row.split('').forEach((v, x) => {
      if (v === '1') g.set(x, y, '#ffffff');
    });
  });
  return g;
}

// ------------------------------------------------------------------- entry

export function generateAllTextures(scene: Phaser.Scene): void {
  for (const [ch, rows] of Object.entries(FONT)) glyphGrid(rows).toTexture(scene, `g_${ch}`);
  for (const s of ALL_SPECIES) speciesGrid(s).toTexture(scene, `fish_${s.id}`);
  subGrid().toTexture(scene, 'sub');
  pearlGrid().toTexture(scene, 'pearl');
  ringGrid(48, '#e4f9ff', 'rgba(190,235,255,0.40)').toTexture(scene, 'bubble');
  ringGrid(11, '#e4f9ff', 'rgba(190,235,255,0.35)', false).toTexture(scene, 'mbub');
  COLORS.forEach((c, i) => gemGrid(c).toTexture(scene, `gem_${i}`));
  SHAPES.forEach((n) => shapeGrid(n).toTexture(scene, `shape_${n}`));
  for (const d of DECOR) DECOR_ART[d.tex]?.().toTexture(scene, d.tex); // shop extras are drawn in shopart.ts
  sparkGrid().toTexture(scene, 'spark');
  arrowGrid().toTexture(scene, 'arrow');
  speakerGrid(true).toTexture(scene, 'ico_snd_on');
  speakerGrid(false).toTexture(scene, 'ico_snd_off');
  sayGrid().toTexture(scene, 'ico_say');
  foodGrid().toTexture(scene, 'flake');
  bookGrid().toTexture(scene, 'ico_book');
  foodJarGrid().toTexture(scene, 'ico_food');
  piggyGrid().toTexture(scene, 'ico_piggy');
  emoteGrid('heart').toTexture(scene, 'emo_heart');
  emoteGrid('smile').toTexture(scene, 'emo_smile');
  waterGrid('#8fdfe6', '#102a55', true).toTexture(scene, 'bg_water');
  waterGrid('#2b86c4', '#08193a', true).toTexture(scene, 'bg_deep');
  sandGrid().toTexture(scene, 'bg_sand');
  shopGrid().toTexture(scene, 'bg_shop');
}
