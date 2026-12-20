import Phaser from 'phaser';
import { FISH_NAMES, W, numWord, type Species } from '../data';
import { REPEAT_PEARLS, isNewCatch, pickCatch } from '../collection';
import { audio } from '../audio';
import { state, update } from '../save';
import { ambientBubbles, burst, fadeIn, fitScale, goto, ox, panel, pixelText, sparkle, tileBg } from '../ui';

function newName(): string {
  const used = new Set(state.fish.map((f) => f.name));
  const free = FISH_NAMES.filter((n) => !used.has(n));
  if (free.length) return free[Math.floor(Math.random() * free.length)];
  return FISH_NAMES[Math.floor(Math.random() * FISH_NAMES.length)] + ' ' + (state.fish.length + 1);
}

/** The reward cut scene: Pip's sub vacuums up a fish. */
export class CatchScene extends Phaser.Scene {
  private hose!: Phaser.GameObjects.Graphics;
  private sub!: Phaser.GameObjects.Image;
  private hoseOn = false;
  private end = { x: 0, y: 0 };
  private ready = false;
  private added = false;

  constructor() {
    super('Catch');
  }

  create(): void {
    fadeIn(this);
    this.ready = false;
    this.added = false;
    this.hoseOn = false;
    tileBg(this, 'bg_deep', 120);
    ambientBubbles(this, 1);
    tileBg(this, 'bg_sand', 222, 5);

    const sp = pickCatch(state.found);

    this.hose = this.add.graphics().setDepth(9);
    this.sub = this.add.image(-60, 66, 'sub').setScale(1.3).setDepth(10);
    this.end = { x: -40, y: 90 };

    audio.speak("Let's catch a fish!");
    audio.whoosh();
    this.tweens.add({ targets: this.sub, x: 112 + ox(), duration: 900, ease: 'Quad.out' });
    this.tweens.add({ targets: this.sub, y: 60, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 900 });

    this.time.delayedCall(1000, () => {
      this.hoseOn = true;
      this.end = { x: this.sub.x - 4, y: this.sub.y + 24 };
      this.tweens.add({ targets: this.end, x: 150 + ox(), y: 130, duration: 600, ease: 'Back.out' });
    });

    this.time.delayedCall(1300, () => this.swimIn(sp));
  }

  private swimIn(sp: Species): void {
    const scale = fitScale(this, `fish_${sp.id}`, 84, 56, 2.4, 1.2);
    const fish = this.add.image(W + 40, sp.swim === 'sand' ? 188 : 150, `fish_${sp.id}`).setScale(scale).setDepth(11);
    this.tweens.add({ targets: fish, x: 250 + ox(), duration: 1300, ease: 'Sine.out' });
    this.tweens.add({ targets: fish, y: fish.y + 5, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.time.delayedCall(2000, () => {
      this.tweens.killTweensOf(fish);
      audio.slurp();
      const sx = fish.x;
      const sy = fish.y;
      const prog = { t: 0 };
      this.tweens.add({
        targets: prog, t: 1, duration: 1100, ease: 'Quad.in',
        onUpdate: () => {
          const t = prog.t;
          const wob = (1 - t) * Math.sin(t * 12) * 14;
          fish.x = sx + (this.end.x - sx) * t;
          fish.y = sy + (this.end.y - sy) * t + wob;
          fish.setScale(scale * (1 - t) + 0.12);
          fish.setAngle(t * 540);
          if (Math.random() < 0.35) burst(this, fish.x, fish.y, 1);
        },
        onComplete: () => {
          fish.destroy();
          this.tweens.add({ targets: this.sub, scale: 1.45, duration: 120, yoyo: true });
          sparkle(this, this.end.x, this.end.y, 10);
          this.time.delayedCall(350, () => this.reveal(sp));
        },
      });
    });
  }

  private reveal(sp: Species): void {
    if (!isNewCatch(sp.id, state.found)) {
      this.revealRepeat(sp);
      return;
    }
    const name = newName();
    this.clearSub();
    update((d) => {
      d.found.push(sp.id);
      d.fish.push({ id: sp.id, name });
    });
    this.added = true;
    audio.fanfare();
    audio.speak(`You caught a ${sp.name}! ${sp.letter}! Its name is ${name}.`);

    const group = this.add.container(W / 2, 112).setDepth(70).setScale(0.2);
    group.add(panel(this, 214, 150, 0x1b5a8e, 0x4a9ad6, 0x103a60));
    const img = this.add.image(0, -34, `fish_${sp.id}`);
    img.setScale(fitScale(this, `fish_${sp.id}`, 100, 60, 4, 1));
    group.add(img);
    group.add(pixelText(this, 'NEW!', -78, -62, 2, 0xff8fb3));
    group.add(pixelText(this, sp.letter, 0, 18, 5, 0xffe14a));
    group.add(pixelText(this, name, 0, 52, 2, 0xffffff));
    this.tweens.add({ targets: group, scale: 1, duration: 450, ease: 'Back.out' });
    this.tweens.add({ targets: img, y: img.y - 4, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    sparkle(this, W / 2, 80, 14);
    this.armContinue();
  }

  /** She already has this one: just pearls. */
  private revealRepeat(sp: Species): void {
    const n = REPEAT_PEARLS[sp.rarity];
    this.clearSub();
    update((d) => void (d.pearls += n));
    this.added = false;
    audio.fanfare();
    audio.speak(`You already have a ${sp.name}! Here are ${numWord(n)} pearls!`);

    const group = this.add.container(W / 2, 112).setDepth(70).setScale(0.2);
    group.add(panel(this, 214, 150, 0x1b5a8e, 0x4a9ad6, 0x103a60));
    const img = this.add.image(0, -42, `fish_${sp.id}`);
    img.setScale(fitScale(this, `fish_${sp.id}`, 70, 40, 3, 1));
    group.add(img);
    const per = Math.min(n, 5);
    const rows = Math.ceil(n / per);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per);
      const inRow = Math.min(per, n - row * per);
      group.add(this.add.image(((i % per) - (inRow - 1) / 2) * 26, -4 + row * 24, 'pearl').setScale(2.1));
    }
    group.add(pixelText(this, `+${n}`, 0, -4 + rows * 24 + 14, 4, 0xffe14a));
    this.tweens.add({ targets: group, scale: 1, duration: 450, ease: 'Back.out' });
    sparkle(this, W / 2, 90, 14);
    this.armContinue();
  }

  private clearSub(): void {
    this.hoseOn = false;
    this.tweens.killTweensOf(this.sub);
    this.tweens.add({ targets: this.sub, x: W + 100, duration: 600, ease: 'Quad.in' });
  }

  private armContinue(): void {
    const cue = this.add.image(W / 2, 214, 'arrow').setScale(2.5).setDepth(80).setAlpha(0);
    this.time.delayedCall(2200, () => {
      this.ready = true;
      cue.setAlpha(1);
      this.tweens.add({ targets: cue, y: 222, duration: 450, yoyo: true, repeat: -1 });
    });
    this.input.on('pointerdown', () => {
      if (this.ready) goto(this, 'Tank', { arrive: this.added });
    });
  }

  update(time: number): void {
    this.hose.clear();
    if (!this.hoseOn) return;
    const nozzle = { x: this.sub.x - 4 * (this.sub.scale / 1.3), y: this.sub.y + 21 * (this.sub.scale / 1.3) };
    const e = this.end;
    const c = { x: nozzle.x + 4 + Math.sin(time / 300) * 3, y: nozzle.y + (e.y - nozzle.y) * 0.8 };
    const N = 16;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) * (1 - t) * nozzle.x + 2 * (1 - t) * t * c.x + t * t * e.x;
      const y = (1 - t) * (1 - t) * nozzle.y + 2 * (1 - t) * t * c.y + t * t * e.y;
      this.hose.fillStyle(0x14243d, 1).fillRect(Math.round(x) - 5, Math.round(y) - 5, 10, 10);
    }
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) * (1 - t) * nozzle.x + 2 * (1 - t) * t * c.x + t * t * e.x;
      const y = (1 - t) * (1 - t) * nozzle.y + 2 * (1 - t) * t * c.y + t * t * e.y;
      this.hose.fillStyle(i % 2 ? 0xffffff : 0xe8383d, 1).fillRect(Math.round(x) - 4, Math.round(y) - 4, 8, 8);
    }
    this.hose.fillStyle(0x14243d, 1).fillRect(Math.round(e.x) - 9, Math.round(e.y) - 3, 18, 10);
    this.hose.fillStyle(0x8a96a8, 1).fillRect(Math.round(e.x) - 8, Math.round(e.y) - 2, 16, 8);
    this.hose.fillStyle(0x3a4658, 1).fillRect(Math.round(e.x) - 6, Math.round(e.y) + 2, 12, 3);
  }
}
