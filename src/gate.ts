// The grown-ups gate: a math problem on a keypad. Parent settings and anything
// destructive (starting over) sit behind it. A toddler can poke the keys, but
// she can't solve "47 + 38", and three misses lock the gate for a minute.
import type Phaser from 'phaser';
import { audio } from './audio';
import { W } from './data';
import { makeProblem } from './problem';
import { NAVY, overlay, panel, pixelText } from './ui';

export const MAX_MISSES = 3;
export const LOCKOUT_MS = 60_000;
let misses = 0;
let lockUntil = 0;

let unlockedUntil = 0;
/** After solving the gate once, the menus stay open to grown-ups for a little while. */
export const menusUnlocked = (): boolean => Date.now() < unlockedUntil;

export interface GateOpts {
  title: string;
  blurb?: string;
  okLabel?: string;
  danger?: boolean;
  onPass: () => void;
  onCancel?: () => void;
}

export function openMathGate(scene: Phaser.Scene, o: GateOpts): void {
  const { keep, close, button } = overlay(scene);
  const cx = W / 2;
  keep(scene.add.rectangle(cx, 120, W, 240, 0x07182c, 0.94).setDepth(200)).setInteractive();
  keep(panel(scene, 252, 196, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(cx, 120).setDepth(201));
  keep(pixelText(scene, o.title, cx, 36, 2, o.danger ? 0xff8f8f : 0xffe14a)).setDepth(202);
  if (o.blurb) keep(pixelText(scene, o.blurb, cx, 50, 1, 0xbfe0ff)).setDepth(202);

  const cancel = (): void => {
    close();
    o.onCancel?.();
  };

  if (Date.now() < lockUntil) {
    const secs = Math.ceil((lockUntil - Date.now()) / 1000);
    keep(pixelText(scene, 'TOO MANY TRIES', cx, 100, 2, 0xffd0d0)).setDepth(202);
    keep(pixelText(scene, `WAIT ${secs} SECONDS`, cx, 124, 2, 0xffffff)).setDepth(202);
    button(cx, 170, 100, 22, 'OK', 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => {
      audio.tap();
      cancel();
    });
    return;
  }

  let problem = makeProblem();
  let entry = '';
  const probText = keep(scene.add.container(cx, 72).setDepth(202));
  const box = keep(scene.add.container(cx, 96).setDepth(202));
  const draw = (): void => {
    probText.removeAll(true);
    probText.add(pixelText(scene, problem.text, 0, 0, 3, 0xffffff));
    box.removeAll(true);
    const g = scene.add.graphics();
    g.fillStyle(NAVY, 1).fillRect(-52, -10, 104, 20).fillStyle(0xfff4d6, 1).fillRect(-50, -8, 100, 16);
    box.add(g);
    box.add(pixelText(scene, `${entry}_`, 0, 0, 2, NAVY, null));
  };
  draw();

  const press = (d: string): void => {
    audio.tap();
    if (entry.length < 4) entry += d;
    draw();
  };
  const wrong = (): void => {
    audio.wrong();
    misses++;
    entry = '';
    scene.tweens.add({ targets: box, x: cx + 6, duration: 50, yoyo: true, repeat: 3, onComplete: () => box.setX(cx) });
    if (misses >= MAX_MISSES) {
      misses = 0;
      lockUntil = Date.now() + LOCKOUT_MS;
      scene.time.delayedCall(450, () => {
        close();
        openMathGate(scene, o); // shows the lockout notice
      });
      return;
    }
    problem = makeProblem();
    draw();
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  digits.forEach((d, i) => {
    const x = cx - 80 + (i % 5) * 40;
    const y = 122 + Math.floor(i / 5) * 24;
    button(x, y, 36, 20, d, 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => press(d));
  });
  button(cx - 82, 172, 78, 22, 'CANCEL', 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => {
    audio.tap();
    cancel();
  });
  button(cx, 172, 66, 22, 'CLEAR', 0x6a3fb0, 0xa57be8, 0x44287a).on('pointerup', () => {
    audio.tap();
    entry = '';
    draw();
  });
  const okFill: [number, number, number] = o.danger ? [0xb02a2a, 0xe86a6a, 0x701818] : [0x2b9a5a, 0x5fd18d, 0x186a3a];
  button(cx + 84, 172, 70, 22, o.okLabel ?? 'OK', ...okFill).on('pointerup', () => {
    if (entry === '') return;
    if (Number(entry) === problem.answer) {
      misses = 0;
      audio.good();
      if (!o.danger) unlockedUntil = Date.now() + 30_000;
      close();
      o.onPass();
    } else wrong();
  });
  keep(pixelText(scene, 'A NEW PROBLEM EVERY TIME', cx, 204, 1, 0x8fb4ff)).setDepth(202);
}
