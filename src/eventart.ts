// Pixel art for the random sea events, drawn in code like the rest of the game.
import type Phaser from 'phaser';

const INK = '#14243d';

export class Px {
  private m = new Map<number, string>();
  constructor(public w: number, public h: number) {}
  set(x: number, y: number, c: string): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.m.set(y * this.w + x, c);
  }
  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m.has(y * this.w + x);
  }
  get(x: number, y: number): string | undefined {
    return this.m.get(y * this.w + x);
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: string): void {
    for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) this.set(x, y, c);
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string): void {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c);
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  /** Return a copy one pixel bigger on every side with an ink outline. */
  outline(col = INK): Px {
    const n = new Px(this.w + 2, this.h + 2);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y);
      if (c) n.set(x + 1, y + 1, c);
    }
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.has(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!n.has(x + dx + 1, y + dy + 1)) n.set(x + dx + 1, y + dy + 1, col);
    }
    return n;
  }
  toTexture(scene: Phaser.Scene, key: string): void {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, this.w, this.h)!;
    const ctx = tex.getContext();
    this.m.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i % this.w, Math.floor(i / this.w), 1, 1);
    });
    tex.refresh();
  }
}

function shark(): Px {
  const g = new Px(66, 30);
  const B = '#6d86a8', L = '#dfe9f5', D = '#4f6788';
  g.ell(34, 15, 29, 9, B);
  for (let y = 18; y < 30; y++) for (let x = 0; x < 66; x++) if (g.has(x, y)) g.set(x, y, L);
  for (let y = 0; y < 8; y++) g.rect(36 - y * 0.5, y, 37 + y * 0.8, y, B);
  for (let y = 1; y < 15; y++) g.rect(0, y, 9 - Math.round((15 - y) * 0.5), y, B);
  for (let y = 16; y < 29; y++) g.rect(0, y, 9 - Math.round((y - 15) * 0.5), y, B);
  for (let y = 23; y < 29; y++) g.rect(30 - (y - 23), y, 38, y, D);
  for (const x of [42, 44, 46]) g.line(x, 11, x, 15, D);
  g.rect(52, 11, 53, 12, INK);
  g.set(52, 11, '#fff');
  g.line(62, 17, 54, 19, INK);
  for (const x of [55, 57, 59]) g.set(x, 18, '#fff');
  return g.outline();
}

function krakenHead(): Px {
  const g = new Px(60, 56);
  const P = '#9a5fd6', Lt = '#bb8af2', Dk = '#6c3fa6';
  g.ell(30, 24, 26, 22, P);
  g.ell(30, 40, 22, 6, P);
  g.ell(24, 12, 9, 5, Lt);
  for (const [x, y] of [[38, 8], [44, 14], [14, 14], [30, 6]]) g.rect(x, y, x + 1, y + 1, Dk);
  g.ell(20, 28, 7, 8, '#fff');
  g.ell(40, 28, 7, 8, '#fff');
  g.rect(22, 28, 24, 32, INK);
  g.rect(42, 28, 44, 32, INK);
  g.set(22, 28, '#fff');
  g.set(42, 28, '#fff');
  g.line(13, 18, 27, 21, Dk);
  g.line(47, 18, 33, 21, Dk);
  g.line(26, 42, 34, 42, Dk);
  return g.outline();
}

function boat(): Px {
  const g = new Px(44, 22);
  for (let y = 11; y < 19; y++) g.rect(2 + Math.floor((y - 11) / 2), y, 41 - Math.floor((y - 11) / 2), y, '#e5484d');
  g.rect(4, 13, 39, 13, '#fff');
  g.rect(14, 3, 28, 10, '#fff');
  g.rect(17, 5, 22, 8, '#6ccbd9');
  g.rect(13, 2, 29, 3, '#3a7bd5');
  g.rect(36, 0, 36, 10, '#8a4f1f');
  g.rect(37, 1, 41, 3, '#ffd34d');
  return g.outline();
}

function poop(): Px {
  const g = new Px(16, 15);
  const M = '#8a5a2b', Lt = '#b07a42', Dk = '#5c3a18';
  g.ell(8, 11, 7, 3.6, M);
  g.ell(8, 7, 5, 3, M);
  g.ell(8, 3.5, 3, 2.5, M);
  g.rect(8, 0, 9, 1, M);
  for (const [x, y] of [[4, 10], [6, 6], [7, 3]]) g.rect(x, y, x + 1, y, Lt);
  g.rect(2, 13, 13, 13, Dk);
  g.rect(5, 6, 6, 7, '#fff');
  g.rect(9, 6, 10, 7, '#fff');
  g.set(6, 7, INK);
  g.set(10, 7, INK);
  g.line(6, 9, 9, 9, Dk);
  return g.outline();
}

function shockedFace(): Px {
  const g = new Px(11, 11);
  g.ell(5, 5, 5, 5, '#ffd34d');
  for (const ex of [3, 7]) {
    g.rect(ex - 1, 3, ex, 5, '#fff');
    g.set(ex, 4, INK);
    g.set(ex, 5, INK);
  }
  g.rect(2, 1, 3, 1, INK);
  g.rect(7, 1, 8, 1, INK);
  g.ell(5, 8, 1.5, 1.7, INK);
  return g.outline();
}

function thoughtBubble(): Px {
  const g = new Px(32, 30);
  g.ell(16, 11, 14, 10, '#fff');
  g.ell(10, 24, 2.5, 2.5, '#fff');
  g.ell(6, 28, 1.5, 1.5, '#fff');
  return g.outline();
}

function hook(): Px {
  const g = new Px(8, 11);
  const S = '#c8d3e8';
  g.line(3, 0, 3, 7, S);
  for (const [x, y] of [[4, 8], [5, 8], [5, 7], [5, 6], [2, 8]]) g.set(x, y, S);
  return g;
}

export function generateEventTextures(scene: Phaser.Scene): void {
  shark().toTexture(scene, 'ev_shark');
  krakenHead().toTexture(scene, 'ev_kraken');
  boat().toTexture(scene, 'ev_boat');
  poop().toTexture(scene, 'ev_poop');
  shockedFace().toTexture(scene, 'ev_face');
  thoughtBubble().toTexture(scene, 'ev_thought');
  hook().toTexture(scene, 'ev_hook');
}
