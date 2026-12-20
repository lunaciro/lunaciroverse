// Pixel art for the shop's extra decor, toys and outfits, plus paint (recoloring) helpers.
import type Phaser from 'phaser';
import { Px } from './eventart';
import { paintById } from './data';
import { state } from './save';

const INK = '#14243d';

function ball(): Px {
  const g = new Px(12, 12);
  const cols = ['#e5484d', '#ffffff', '#3a7bd5', '#ffd34d'];
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    if ((x - 5.5) ** 2 + (y - 5.5) ** 2 <= 30) {
      const a = (Math.atan2(y - 5.5, x - 5.5) * 180 / Math.PI + 360 + 25) % 360;
      g.set(x, y, cols[Math.floor(a / 90) % 4]);
    }
  }
  g.set(3, 3, '#fff'); g.set(4, 3, '#fff'); g.set(3, 4, '#fff');
  return g.outline();
}
function duck(): Px {
  const g = new Px(15, 13);
  const Y = '#ffd34d', D = '#e8a91a';
  g.ell(6, 8, 6, 3.6, Y); g.ell(10, 4, 3, 3, Y); g.rect(5, 10, 9, 11, D); g.rect(13, 4, 14, 5, '#ff8f3a'); g.set(11, 3, INK); g.rect(3, 7, 6, 8, D);
  g.set(9, 2, '#fff6b8'); g.set(10, 2, '#fff6b8');
  return g.outline();
}
function bubbler(): Px {
  const g = new Px(16, 20);
  const S = '#8a96a8', L = '#c8d3e8', Dk = '#5a6578';
  g.rect(2, 9, 13, 17, S); g.rect(2, 9, 13, 10, L); g.rect(2, 16, 13, 17, Dk); g.rect(1, 18, 4, 19, Dk); g.rect(11, 18, 14, 19, Dk);
  g.rect(5, 12, 10, 15, '#14305c'); g.set(6, 13, '#6be58f'); g.set(8, 13, '#ffd34d'); g.set(9, 14, '#e5484d');
  g.rect(5, 5, 10, 8, '#e8932a'); g.rect(6, 3, 9, 4, '#ff8f3a'); g.rect(7, 1, 8, 2, '#bfeaff');
  return g.outline();
}
function magicChest(open: boolean): Px {
  const g = new Px(24, open ? 26 : 22);
  const B = '#8a4f1f', Bd = '#5c3410', Go = '#f0b429';
  const top = open ? 4 : 0; // body starts lower when the lid is up
  if (open) {
    g.ell(12, 9, 10, 8, '#fff3a8'); g.ell(12, 9, 7, 6, '#fffbd6');
    g.rect(2, 3, 21, 7, Bd); g.rect(2, 3, 21, 4, B); g.rect(2, 3, 2, 7, Go); g.rect(21, 3, 21, 7, Go);
    for (const [x, y] of [[5, 12], [8, 11], [15, 11], [18, 12], [12, 10]]) g.ell(x, y, 1.6, 1.6, '#fff2f7');
  } else {
    g.rect(2, 1, 21, 8, B); g.rect(2, 1, 21, 2, '#b06a2a'); g.rect(2, 1, 2, 8, Go); g.rect(21, 1, 21, 8, Go);
  }
  const y0 = 9 + top, y1 = open ? 24 : 20;
  g.rect(1, y0 + 4 - 4 + 0, 22, y1, B); g.rect(1, y0, 22, y0 + 1, '#b06a2a'); g.rect(1, y1 - 2, 22, y1, Bd);
  g.rect(1, y0, 1, y1, Go); g.rect(22, y0, 22, y1, Go); g.rect(11, y0, 12, y1, Go);
  g.set(11, y0 + 5, INK); g.set(12, y0 + 5, INK);
  return g.outline();
}
function toyBoat(): Px {
  const g = new Px(16, 17);
  g.rect(2, 11, 13, 14, '#e5484d'); g.rect(3, 14, 12, 15, '#b8323a'); g.rect(7, 1, 7, 11, '#8a4f1f');
  for (let i = 0; i < 9; i++) g.rect(8, 2 + i, 8 + Math.floor((9 - i) / 2), 2 + i, '#fff');
  g.rect(2, 11, 13, 11, '#fff');
  return g.outline();
}
function lighthouse(): Px {
  const g = new Px(18, 46);
  for (let y = 12; y < 40; y++) {
    const w = 3 + (y - 12) * 0.12;
    g.rect(9 - w, y, 9 + w, y, Math.floor((y - 12) / 5) % 2 === 0 ? '#fff' : '#e5484d');
  }
  g.rect(4, 10, 13, 11, '#3a4660'); g.rect(6, 5, 11, 9, '#fff3a8'); g.rect(6, 5, 11, 5, '#ffd34d'); g.rect(5, 3, 12, 4, '#e5484d'); g.rect(7, 1, 10, 2, '#e5484d');
  g.set(8, 0, '#8a96a8'); g.set(9, 0, '#8a96a8'); g.rect(7, 24, 10, 28, '#14305c'); g.rect(3, 40, 14, 45, '#6b6f8a'); g.rect(1, 43, 16, 45, '#8b8fa8');
  return g.outline();
}
function anchor(): Px {
  const g = new Px(14, 17);
  const S = '#8a96a8';
  g.ell(7, 2, 2, 2, S); g.set(7, 2, '#fff'); g.rect(7, 4, 7, 13, S); g.rect(4, 6, 10, 7, S);
  g.line(2, 10, 7, 15, S); g.line(12, 10, 7, 15, S); g.rect(1, 9, 3, 10, S); g.rect(11, 9, 13, 10, S); g.rect(6, 4, 6, 13, '#c8d3e8');
  return g.outline();
}
function seaLamp(): Px {
  const g = new Px(10, 14);
  g.rect(2, 3, 7, 12, '#7fe0c8'); g.rect(3, 4, 6, 11, '#c8fff0'); g.rect(4, 6, 5, 9, '#fffbd6'); g.rect(3, 1, 6, 2, '#8a96a8'); g.rect(1, 12, 8, 13, '#5a6578'); g.set(3, 5, '#fff');
  return g.outline();
}
function kelp(): Px {
  const g = new Px(14, 42);
  for (const [x0, col, ph] of [[2, '#2f9e5a', 0], [6, '#3dbb6e', 1.5], [10, '#2f9e5a', 3]] as const) {
    for (let y = 0; y < 41; y++) { const x = x0 + Math.round(Math.sin(y / 5 + ph) * 1.6); g.rect(x, y, x + 1, y, col); }
  }
  return g.outline();
}
function clam(): Px {
  const g = new Px(24, 15);
  g.ell(12, 11, 11, 4, '#e7a6d0'); g.ell(12, 7, 11, 6, '#c77dbd'); g.rect(1, 8, 22, 11, '#e7a6d0'); g.ell(12, 9, 7, 3, '#fff0f8'); g.ell(12, 9, 2.5, 2.5, '#fff2f7'); g.set(11, 8, '#fff');
  for (let x = 3; x < 22; x += 3) g.line(x, 3, x, 6, '#a45a9c');
  return g.outline();
}
function partyHat(): Px {
  const g = new Px(9, 11);
  for (let y = 0; y < 9; y++) { const w = Math.floor(y / 2); g.rect(4 - w, 2 + y, 4 + w, 2 + y, Math.floor(y / 2) % 2 === 0 ? '#ff7ab8' : '#ffd34d'); }
  g.ell(4, 1, 1.5, 1.5, '#fff'); g.rect(1, 10, 7, 10, '#e0559a');
  return g.outline();
}
function crown(): Px {
  const g = new Px(11, 8);
  const Gd = '#ffd34d'; g.rect(1, 3, 9, 7, Gd);
  for (const x of [1, 5, 9]) g.rect(x, 0, x, 3, Gd);
  g.rect(1, 7, 9, 7, '#e8a91a'); g.set(5, 5, '#e5484d'); g.set(2, 5, '#3a7bd5'); g.set(8, 5, '#3a7bd5');
  return g.outline();
}
function bow(): Px {
  const g = new Px(11, 7); const P = '#ff7ab8';
  g.rect(0, 1, 3, 5, P); g.rect(7, 1, 10, 5, P); g.rect(1, 2, 3, 4, '#ff9fcb'); g.rect(7, 2, 9, 4, '#ff9fcb'); g.rect(4, 2, 6, 4, '#e0559a');
  return g.outline();
}
function shades(): Px {
  const g = new Px(12, 5); g.rect(0, 1, 4, 3, INK); g.rect(7, 1, 11, 3, INK); g.rect(5, 1, 6, 1, INK); g.set(1, 1, '#8fb4ff'); g.set(8, 1, '#8fb4ff');
  return g.outline();
}
function flower(): Px {
  const g = new Px(8, 8);
  for (const [x, y] of [[3, 0], [0, 3], [6, 3], [3, 6], [1, 1], [5, 1], [1, 5], [5, 5]]) g.rect(x, y, x + 1, y + 1, '#ff9fcb');
  g.rect(3, 3, 4, 4, '#ffd34d');
  return g.outline();
}

function bucket(): Px {
  const g = new Px(12, 13); const col = '#ff6f91';
  g.rect(2, 5, 9, 11, '#8a96a8'); g.rect(2, 5, 9, 6, col); g.rect(2, 10, 9, 11, '#5a6578'); g.line(2, 5, 5, 1, '#c8d3e8'); g.line(9, 5, 6, 1, '#c8d3e8'); g.rect(3, 7, 4, 9, col);
  return g.outline();
}

/** Where an outfit sits on a fish, relative to the fish's center. Sprites are anchored at their bottom-center (shades: center). */
export function outfitPose(id: string, dispW: number, dispH: number, flip: boolean): { x: number; y: number; s: number; originY: number } {
  const f = flip ? -1 : 1;
  const s = Math.max(0.8, Math.min(2.4, dispW / 40));
  switch (id) {
    case 'shades': return { x: f * 0.24 * dispW, y: -0.06 * dispH, s, originY: 0.5 };
    case 'bow': return { x: -f * 0.04 * dispW, y: -0.4 * dispH, s, originY: 1 };
    case 'flower': return { x: f * 0.02 * dispW, y: -0.38 * dispH, s, originY: 1 };
    case 'crown': return { x: f * 0.12 * dispW, y: -0.44 * dispH, s, originY: 1 };
    default: return { x: f * 0.12 * dispW, y: -0.45 * dispH, s, originY: 1 }; // party hat
  }
}

export function generateShopTextures(scene: Phaser.Scene): void {
  const all: [string, Px][] = [
    ['t_ball', ball()], ['t_duck', duck()], ['t_boat', toyBoat()], ['t_bubbler', bubbler()],
    ['t_magicchest', magicChest(false)], ['t_magicchest_open', magicChest(true)],
    ['d_lighthouse', lighthouse()], ['d_anchor', anchor()], ['d_lamp', seaLamp()], ['d_kelp', kelp()], ['d_clam', clam()],
    ['ico_paint', bucket()], ['o_partyhat', partyHat()], ['o_crown', crown()], ['o_bow', bow()], ['o_shades', shades()], ['o_flower', flower()],
  ];
  for (const [k, g] of all) g.toTexture(scene, k);
}

// ------------------------------------------------------------------- paint

function hexHue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return rgbToHsl((n >> 16) & 255, (n >> 8) & 255, n & 255)[0];
}
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

/** A recolored copy of a texture (made once, then reused). `sub` only recolors the yellow-orange body. */
export function paintedKey(scene: Phaser.Scene, texKey: string, paintId: string, mode: 'sub' | 'decor'): string {
  const paint = paintById(paintId);
  if (!paint || (mode === 'sub' && paintId === 'yellow')) return texKey;
  const key = `${texKey}__${paintId}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(texKey).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  const w = src.width, h = src.height;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d')!;
  cx.drawImage(src, 0, 0);
  const img = cx.getImageData(0, 0, w, h);
  const hue = hexHue(paint.hex);
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] === 0) continue;
    const [ph, ps, pl] = rgbToHsl(img.data[i], img.data[i + 1], img.data[i + 2]);
    const hit = mode === 'sub' ? ps > 0.5 && ph >= 18 && ph <= 62 : ps > 0.3 && pl > 0.15 && pl < 0.92;
    if (!hit) continue;
    const [r, g, b] = hslToRgb(hue, Math.max(ps, 0.55), pl);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b;
  }
  const tex = scene.textures.createCanvas(key, w, h)!;
  tex.getContext().putImageData(img, 0, 0);
  tex.refresh();
  return key;
}

/** The texture for her submarine, in whatever paint she picked. */
export function subKey(scene: Phaser.Scene): string {
  return state.subColor ? paintedKey(scene, 'sub', state.subColor, 'sub') : 'sub';
}
/** A decoration's texture in its painted color, if she painted that kind. */
export function decorKey(scene: Phaser.Scene, id: string, tex: string): string {
  const p = state.decorPaint[id];
  return p ? paintedKey(scene, tex, p, 'decor') : tex;
}
