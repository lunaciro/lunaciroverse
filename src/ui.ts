import Phaser from 'phaser';
import { hasGlyph } from './sprites';
import { subKey } from './shopart';
import { audio } from './audio';
import { state } from './save';
import { W, TILE_W } from './data';

export const NAVY = 0x14243d;

/** Left offset that centres the original 320-wide design inside the current (maybe wider) screen. */
export const ox = (): number => (W - TILE_W) / 2;

/**
 * Fill the whole screen width with a 320-wide backdrop tile. Neighbouring tiles are mirrored so hills,
 * kelp and rays join up without a seam. The middle tile is never flipped.
 */
export function tileBg(scene: Phaser.Scene, key: string, y: number, depth = 0): Phaser.GameObjects.Image[] {
  const half = Math.ceil((Math.ceil(W / TILE_W) - 1) / 2);
  const out: Phaser.GameObjects.Image[] = [];
  for (let k = -half; k <= half; k++) {
    out.push(scene.add.image(W / 2 + k * TILE_W, y, key).setFlipX(Math.abs(k) % 2 === 1).setDepth(depth));
  }
  return out;
}

/** Scale that fits a texture inside maxW x maxH, never above `cap` and never below `floor`. */
export function fitScale(scene: Phaser.Scene, key: string, maxW: number, maxH: number, cap = 4, floor = 0.5): number {
  const f = scene.textures.getFrame(key);
  return Math.max(floor, Math.min(cap, maxW / f.width, maxH / f.height));
}

/** Draw text with the built-in 5x7 pixel font. Origin is the center. */
export function pixelText(
  scene: Phaser.Scene,
  str: string,
  x: number,
  y: number,
  scale = 2,
  color = 0xffffff,
  shadow: number | null = NAVY,
): Phaser.GameObjects.Container {
  const text = str.toUpperCase();
  const adv = 6 * scale;
  const total = text.length * adv - scale;
  const c = scene.add.container(x, y);
  const startX = -total / 2;
  const top = -(7 * scale) / 2;
  const add = (tint: number, dx: number, dy: number) => {
    [...text].forEach((ch, i) => {
      if (!hasGlyph(ch)) return;
      const img = scene.add.image(startX + i * adv + dx, top + dy, `g_${ch}`).setOrigin(0, 0).setScale(scale).setTint(tint);
      c.add(img);
    });
  };
  if (shadow !== null) add(shadow, scale, scale);
  add(color, 0, 0);
  c.setSize(total, 7 * scale);
  return c;
}

/** A chunky beveled panel with a gold frame, drawn centered on (0,0). */
export function panel(
  scene: Phaser.Scene,
  w: number,
  h: number,
  fill = 0x2b6cb0,
  hi = 0x63a4e8,
  lo = 0x174a82,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const x = -w / 2;
  const y = -h / 2;
  g.fillStyle(NAVY, 1).fillRect(x, y, w, h);
  g.fillStyle(0xffd34d, 1).fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle(NAVY, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle(fill, 1).fillRect(x + 3, y + 3, w - 6, h - 6);
  g.fillStyle(hi, 1).fillRect(x + 3, y + 3, w - 6, 2).fillRect(x + 3, y + 3, 2, h - 6);
  g.fillStyle(lo, 1).fillRect(x + 3, y + h - 5, w - 6, 2).fillRect(x + w - 5, y + 3, 2, h - 6);
  return g;
}

export interface BtnOpts {
  fill?: number;
  hi?: number;
  lo?: number;
  iconScale?: number;
  pulse?: boolean;
}

export function iconButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  iconKey: string,
  onClick: () => void,
  opts: BtnOpts = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  c.add(panel(scene, w, h, opts.fill, opts.hi, opts.lo));
  const icon = scene.add.image(0, 0, iconKey).setScale(opts.iconScale ?? 1);
  c.add(icon);
  // generous hit area for small fingers
  c.setSize(w + 10, h + 10);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.93));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    audio.tap();
    onClick();
  });
  if (opts.pulse) {
    scene.tweens.add({ targets: icon, scale: (opts.iconScale ?? 1) * 1.1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  return c;
}

/** Fade out, then switch scenes. Guards against double taps. */
export function goto(scene: Phaser.Scene, key: string, data?: object): void {
  const s = scene as Phaser.Scene & { __leaving?: boolean };
  if (s.__leaving) return;
  s.__leaving = true;
  scene.input.enabled = false;
  const cam = scene.cameras.main;
  cam.fadeOut(220, 7, 24, 44);
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}

export function fadeIn(scene: Phaser.Scene): void {
  (scene as Phaser.Scene & { __leaving?: boolean }).__leaving = false;
  scene.cameras.main.fadeIn(220, 7, 24, 44);
}

/** Pearl total, top-left. */
export class PearlCounter {
  readonly container: Phaser.GameObjects.Container;
  private text?: Phaser.GameObjects.Container;
  private icon: Phaser.GameObjects.Image;
  constructor(private scene: Phaser.Scene, x: number, y: number) {
    this.container = scene.add.container(x, y);
    this.container.add(panel(scene, 62, 20, 0x14507a, 0x3a86b8, 0x0b3050));
    this.icon = scene.add.image(-21, 0, 'pearl').setScale(1.3);
    this.container.add(this.icon);
    this.setValue(state.pearls);
  }
  setValue(n: number): void {
    this.text?.destroy();
    this.text = pixelText(this.scene, String(n), 8, 0, 2, 0xffffff, NAVY);
    this.container.add(this.text);
  }
  bump(): void {
    this.scene.tweens.add({ targets: this.icon, scale: 1.9, duration: 90, yoyo: true });
  }
  get worldX(): number {
    return this.container.x - 21;
  }
  get worldY(): number {
    return this.container.y;
  }
}

/** Little sub icon (bottom-right) that always means "go home". */
export function homeButton(scene: Phaser.Scene, onClick: () => void): Phaser.GameObjects.Container {
  return iconButton(scene, W - 24, 222, 40, 26, subKey(scene), onClick, { iconScale: 0.42, fill: 0x2b6cb0 });
}

/** Burst of small bubbles. */
export function burst(scene: Phaser.Scene, x: number, y: number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random();
    const d = 14 + Math.random() * 14;
    const b = scene.add.image(x, y, 'mbub').setScale(0.6 + Math.random() * 0.5).setDepth(50);
    scene.tweens.add({
      targets: b,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d - 6,
      alpha: 0,
      duration: 420 + Math.random() * 200,
      ease: 'Quad.out',
      onComplete: () => b.destroy(),
    });
  }
}

export function sparkle(scene: Phaser.Scene, x: number, y: number, n = 8): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = scene.add.image(x, y, 'spark').setDepth(60).setScale(0.6 + Math.random() * 0.8);
    scene.tweens.add({
      targets: s,
      x: x + Math.cos(a) * (26 + Math.random() * 14),
      y: y + Math.sin(a) * (26 + Math.random() * 14),
      alpha: 0,
      angle: 90,
      duration: 700,
      ease: 'Cubic.out',
      onComplete: () => s.destroy(),
    });
  }
}

/** Slow ambient bubbles rising behind everything. */
export function ambientBubbles(scene: Phaser.Scene, depth = 1, width = W): void {
  scene.time.addEvent({
    delay: 650,
    loop: true,
    callback: () => {
      const x = 12 + Math.random() * (width - 24);
      const b = scene.add.image(x, 246, 'mbub').setScale(0.7 + Math.random() * 0.9).setAlpha(0.7).setDepth(depth);
      scene.tweens.add({
        targets: b,
        y: -10,
        x: x + (Math.random() - 0.5) * 30,
        duration: 6000 + Math.random() * 4000,
        onComplete: () => b.destroy(),
      });
    },
  });
}

/** Collects overlay objects, pins them to the screen (the tank scrolls) and can remove them all. */
export function overlay(scene: Phaser.Scene): {
  keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T;
  close: () => void;
  button: (x: number, y: number, w: number, h: number, label: string, fill: number, hi: number, lo: number) => Phaser.GameObjects.Container;
} {
  const objs: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
    objs.push(o);
    return o;
  };
  const close = (): void => {
    for (const o of objs) {
      scene.tweens.killTweensOf(o);
      o.destroy();
    }
  };
  const button = (x: number, y: number, w: number, h: number, label: string, fill: number, hi: number, lo: number): Phaser.GameObjects.Container => {
    const c = scene.add.container(x, y).setDepth(202);
    c.add(panel(scene, w, h, fill, hi, lo));
    c.add(pixelText(scene, label, 0, 0, 2, 0xffffff));
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    return keep(c);
  };
  return { keep, close, button };
}
