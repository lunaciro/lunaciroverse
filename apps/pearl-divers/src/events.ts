// The four random sea events. Each plays during a breather between puzzles, never
// more than once per dive (see eventplan.ts). Nobody gets hurt: fish just get out
// of the way, and tapping the star of the show makes it do something silly.
import Phaser from 'phaser';
import { SPECIES, W } from './data';
import { audio } from './audio';
import { burst, fitScale, pixelText } from './ui';
import type { EventKind } from './eventplan';

export interface EventRun {
  ms: number; // how long the breather lasts
  intro: string;
  outro: string;
}

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const ramp = (t: number, a: number, b: number): number => {
  const r = Phaser.Math.Clamp((t - a) / (b - a), 0, 1);
  return r * r * (3 - 2 * r);
};

/** A little swimmer that is part of the scene: a container of the fish image and a hidden "!". */
function extraFish(scene: Phaser.Scene, x: number, y: number, bag: Phaser.GameObjects.GameObject[]): { c: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; mark: Phaser.GameObjects.Container } {
  const key = `fish_${pick(SPECIES.filter((s) => s.swim === 'swim')).id}`;
  const img = scene.add.image(0, 0, key).setScale(fitScale(scene, key, 44, 28, 1.7, 0.6));
  const mark = pixelText(scene, '!', 0, -20, 2, 0xff6b6b).setAlpha(0);
  const c = scene.add.container(x, y, [img, mark]).setDepth(7).setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 400 });
  scene.tweens.add({ targets: img, y: -3, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  bag.push(c);
  return { c, img, mark };
}

function smile(scene: Phaser.Scene, x: number, y: number): void {
  const e = scene.add.image(x, y, 'emo_smile').setScale(1.6).setDepth(12);
  scene.tweens.add({ targets: e, y: y - 22, alpha: 0, duration: 900, ease: 'Sine.out', onComplete: () => e.destroy() });
}

// ------------------------------------------------------------------- shark

function shark(scene: Phaser.Scene, bag: Phaser.GameObjects.GameObject[]): EventRun {
  const ms = 7200;
  const dim = scene.add.rectangle(W / 2, 120, W, 240, 0x001a33, 0).setDepth(3);
  scene.tweens.add({ targets: dim, alpha: 0.22, duration: 900, hold: 4400, yoyo: true });
  const shadow = scene.add.ellipse(-110, 214, 150, 12, 0x000000, 0.25).setDepth(4);
  const s = scene.add.image(-110, 104, 'ev_shark').setScale(2.4).setDepth(6).setInteractive({ useHandCursor: true });
  bag.push(dim, shadow, s);
  const go = { targets: [s, shadow], x: W + 120, delay: 1000, duration: 5200, ease: 'Sine.inOut' };
  scene.tweens.add(go);
  scene.tweens.add({ targets: s, y: 96, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  scene.time.delayedCall(500, () => audio.rumble());

  for (const [fx, fy] of [[W * 0.28, 150], [W * 0.5, 178], [W * 0.74, 134]]) {
    const f = extraFish(scene, fx, fy, bag);
    scene.time.delayedCall(1300 + Math.random() * 400, () => {
      f.mark.setAlpha(1);
      scene.tweens.add({ targets: f.c, x: W + 70, duration: 1100, ease: 'Quad.in' });
    });
  }
  let busy = false;
  s.on('pointerup', () => {
    if (busy) return;
    busy = true;
    audio.pop();
    smile(scene, s.x, s.y - 40);
    scene.tweens.add({ targets: s, angle: 8, duration: 90, yoyo: true, repeat: 3, onComplete: () => { s.setAngle(0); busy = false; } });
  });
  return { ms, intro: 'Whoa! A big shark!', outro: 'Phew! He swam away.' };
}

// ------------------------------------------------------------------ kraken

function kraken(scene: Phaser.Scene, bag: Phaser.GameObjects.GameObject[]): EventRun {
  const ms = 7800;
  const hx = W - 68;
  const head = scene.add.image(hx, 340, 'ev_kraken').setScale(1.9).setDepth(6).setInteractive({ useHandCursor: true });
  const arms = scene.add.graphics().setDepth(5);
  bag.push(head, arms);
  scene.tweens.add({ targets: head, y: 96, duration: 1400, delay: 500, ease: 'Back.out' });
  scene.tweens.add({ targets: head, y: 350, duration: 1400, delay: 6200, ease: 'Sine.in' });
  scene.tweens.add({ targets: head, angle: 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  scene.time.delayedCall(500, () => audio.rumble());

  const arm = [
    { dx: -34, tx: 0.1, ty: 196, amp: 16, waves: 3 },
    { dx: -8, tx: 0.38, ty: 216, amp: 10, waves: 2.5 },
    { dx: 24, tx: 0.95, ty: 224, amp: 10, waves: 2 },
    { dx: -44, tx: 0.45, ty: 70, amp: 12, waves: 2.5 },
  ];
  scene.tweens.addCounter({
    from: 0, to: 1, duration: ms,
    onUpdate: (tw) => {
      const t = tw.getValue()! * ms;
      const ext = ramp(t, 1500, 2800) - ramp(t, 5200, 6400);
      arms.clear();
      if (ext <= 0.01) return;
      const wave = t / 380;
      for (let pass = 0; pass < 3; pass++) {
        for (const a of arm) {
          const sx = head.x + a.dx;
          const sy = head.y + 40;
          const ex = sx + (a.tx * W - sx) * ext;
          const ey = sy + (a.ty - sy) * ext;
          const n = 34;
          for (let i = 0; i <= n; i++) {
            const k = i / n;
            const x = Math.round(sx + (ex - sx) * k);
            const y = Math.round(sy + (ey - sy) * k + a.amp * ext * Math.sin(k * a.waves * Math.PI + wave) * (1 - 0.3 * k));
            const r = 7 - 5 * k;
            if (pass === 0) arms.fillStyle(0x14243d, 1).fillCircle(x, y, r + 1.5);
            else if (pass === 1) arms.fillStyle(0x9a5fd6, 1).fillCircle(x, y, r);
            else if (i % 6 === 3) arms.fillStyle(0xe3c7ff, 1).fillRect(x, y + Math.round(r * 0.45), 2, 2);
          }
        }
      }
    },
  });

  for (const [fx, fy] of [[W * 0.18, 130], [W * 0.34, 90], [W * 0.5, 170]]) {
    const f = extraFish(scene, fx, fy, bag);
    f.img.setFlipX(true);
    scene.time.delayedCall(1700 + Math.random() * 500, () => {
      f.mark.setAlpha(1);
      scene.tweens.add({ targets: f.c, x: -70, duration: 1300, ease: 'Quad.in' });
    });
  }
  let busy = false;
  head.on('pointerup', () => {
    if (busy) return;
    busy = true;
    audio.pop();
    smile(scene, head.x, head.y - 60);
    scene.tweens.add({ targets: head, scaleY: 1.6, duration: 120, yoyo: true, onComplete: () => { busy = false; } });
  });
  return { ms, intro: 'A kraken! Say hello!', outro: 'Bye bye, kraken!' };
}

// -------------------------------------------------------------------- boat

function fishingBoat(scene: Phaser.Scene, bag: Phaser.GameObjects.GameObject[]): EventRun {
  const ms = 8400;
  const bx = W * 0.62;
  const b = scene.add.image(W + 70, 32, 'ev_boat').setScale(1.5).setDepth(6).setInteractive({ useHandCursor: true });
  const gfx = scene.add.graphics().setDepth(6);
  const hook = scene.add.image(0, 0, 'ev_hook').setScale(1.5).setDepth(6).setAlpha(0);
  bag.push(b, gfx, hook);
  scene.tweens.add({ targets: b, x: bx, duration: 1500, ease: 'Sine.out' });
  scene.tweens.add({ targets: b, x: W + 90, duration: 1500, delay: 6900, ease: 'Sine.in' });
  scene.tweens.add({ targets: b, y: 36, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  scene.time.delayedCall(900, () => audio.horn());

  const tipDX = -46;
  const hookTop = 52;
  const hookLow = 156;
  let tipX = bx + tipDX;
  scene.tweens.addCounter({
    from: 0, to: 1, duration: ms,
    onUpdate: (tw) => {
      const t = tw.getValue()! * ms;
      const down = ramp(t, 1500, 3000) - ramp(t, 5800, 7200);
      const tx = b.x + tipDX;
      const ty = b.y - 18;
      tipX = tx;
      gfx.clear();
      gfx.lineStyle(2, 0x8a4f1f, 1).lineBetween(b.x - 14, b.y - 4, tx, ty);
      const hy = hookTop + (hookLow - hookTop) * down;
      hook.setAlpha(down > 0.02 ? 1 : 0).setPosition(tx + 1, hy + 9);
      if (down > 0.02) {
        gfx.lineStyle(1, 0xffffff, 0.85).lineBetween(tx, ty, tx, hy);
        gfx.fillStyle(0xff8fb0, 1).fillRect(tx - 4, hy + 16, 4, 3).fillRect(tx - 1, hy + 18, 4, 3).fillRect(tx + 2, hy + 16, 4, 3);
      }
      if (down > 0.95) {
        gfx.lineStyle(1, 0xffd34d, 0.8);
        for (let k = 0; k < 12; k++) {
          const a0 = (k / 12) * Math.PI * 2;
          gfx.beginPath().arc(tx, hy + 12, 28, a0, a0 + 0.32).strokePath();
        }
      }
    },
  });

  // two fish wander over, spot the hook and head the other way
  const left = extraFish(scene, -50, 150, bag);
  const right = extraFish(scene, W + 50, 160, bag);
  left.c.setAlpha(1);
  right.c.setAlpha(1);
  right.img.setFlipX(true);
  scene.time.delayedCall(2800, () => scene.tweens.add({ targets: right.c, x: tipX + 40, duration: 1300, ease: 'Sine.out' }));
  scene.time.delayedCall(3200, () => scene.tweens.add({ targets: left.c, x: tipX - 40, duration: 1300, ease: 'Sine.out' }));
  scene.time.delayedCall(4700, () => {
    right.mark.setAlpha(1);
    right.img.setFlipX(false);
    scene.tweens.add({ targets: right.c, x: W + 70, duration: 1500, ease: 'Quad.in' });
  });
  scene.time.delayedCall(5000, () => {
    left.mark.setAlpha(1);
    left.img.setFlipX(true);
    scene.tweens.add({ targets: left.c, x: -70, duration: 1500, ease: 'Quad.in' });
  });
  let busy = false;
  b.on('pointerup', () => {
    if (busy) return;
    busy = true;
    audio.horn();
    scene.tweens.add({ targets: b, scale: 1.7, duration: 120, yoyo: true, onComplete: () => { busy = false; } });
  });
  return { ms, intro: 'Look, a fishing boat! Stay away from the hook, fish!', outro: 'The boat is going away.' };
}

// ---------------------------------------------------------------- surprise

function surprise(scene: Phaser.Scene, bag: Phaser.GameObjects.GameObject[]): EventRun {
  const ms = 6800;
  const px = Phaser.Math.Clamp(W / 2 + (Math.random() - 0.5) * 80, 90, W - 90);
  const p = scene.add.image(px, -24, 'ev_poop').setScale(2.2).setDepth(6).setInteractive({ useHandCursor: true });
  bag.push(p);
  scene.time.delayedCall(500, () => scene.tweens.add({ targets: p, angle: 14, duration: 250, yoyo: true, repeat: -1 }));
  const fish = [px - 130, px - 75, px + 80, px + 130].map((x, i) => extraFish(scene, Phaser.Math.Clamp(x, 28, W - 28), [120, 172, 150, 112][i], bag));
  let popped = false;
  const pop = (): void => {
    if (popped) return;
    popped = true;
    audio.pop();
    burst(scene, p.x, p.y, 10);
    p.destroy();
  };
  scene.tweens.add({
    targets: p, y: 190, duration: 1500, delay: 700, ease: 'Quad.in',
    onComplete: () => {
      if (popped) return;
      p.setAngle(0);
      scene.tweens.killTweensOf(p);
      audio.plop();
      scene.tweens.add({ targets: p, scaleY: 1.8, scaleX: 2.6, duration: 120, yoyo: true });
      const plop = pixelText(scene, 'PLOP!', px, 160, 2, 0xffd34d).setDepth(12);
      scene.tweens.add({ targets: plop, y: 142, alpha: 0, duration: 1100, onComplete: () => plop.destroy() });
      for (let k = 0; k < 3; k++) {
        const wisp = scene.add.rectangle(px - 12 + k * 12, 176, 2, 6, 0xa8c040, 0.9).setDepth(7);
        bag.push(wisp);
        scene.tweens.add({ targets: wisp, y: 150, alpha: 0, duration: 900, delay: k * 250, repeat: 4 });
      }
      // everyone is shocked: a thought bubble with a shocked face, then they run for it
      for (const f of fish) {
        const bubble = scene.add.image(0, -36, 'ev_thought').setScale(1.1);
        const face = scene.add.image(0, -40, 'ev_face').setScale(1.1);
        f.c.add([bubble, face]);
        const dir = f.c.x < px ? -1 : 1;
        f.img.setFlipX(dir < 0);
        scene.time.delayedCall(450 + Math.random() * 250, () => {
          scene.tweens.add({ targets: f.c, x: dir > 0 ? W + 70 : -70, duration: 1900, ease: 'Quad.in' });
        });
      }
    },
  });
  scene.time.delayedCall(ms - 1700, pop);
  p.on('pointerup', pop);
  return { ms, intro: 'Uh oh! What was that?', outro: "Whew! Everybody's okay." };
}

/** Start an event and return how long the breather should last. */
export function playEvent(scene: Phaser.Scene, kind: EventKind): EventRun {
  const bag: Phaser.GameObjects.GameObject[] = [];
  const run = { shark, kraken, boat: fishingBoat, surprise }[kind](scene, bag);
  // belt and braces: clear anything still on screen once the event is over
  scene.time.delayedCall(run.ms + 300, () => {
    for (const o of bag) if (o.scene) o.destroy();
  });
  return run;
}
