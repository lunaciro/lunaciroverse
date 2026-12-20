// A little on-screen keyboard (letters, digits, space) for naming a save. It works on a
// tablet with no keyboard, and a real keyboard works too.
import type Phaser from 'phaser';
import { audio } from './audio';
import { W } from './data';
import { MAX_NAME, cleanName } from './save';
import { overlay, panel, pixelText } from './ui';

const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function openNameEntry(
  scene: Phaser.Scene,
  opts: { title: string; initial: string; onDone: (name: string) => void; onCancel: () => void },
): void {
  const { keep, close, button } = overlay(scene);
  keep(scene.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.94).setDepth(200)).setInteractive();
  keep(panel(scene, 302, 218, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(W / 2, 120).setDepth(201));
  keep(pixelText(scene, opts.title, W / 2, 28, 2, 0xffe14a)).setDepth(202);

  // the name so far, with a blinking cursor
  keep(panel(scene, 262, 24, 0x0b1c36, 0x2a4a7a, 0x06101f).setPosition(W / 2, 52).setDepth(202));
  let value = cleanName(opts.initial);
  let shown: Phaser.GameObjects.Container | null = null;
  let cursor = true;
  const draw = (): void => {
    shown?.destroy();
    shown = pixelText(scene, value + (cursor && value.length < MAX_NAME ? '-' : ' '), W / 2, 52, 2, 0xffffff).setDepth(203).setScrollFactor(0);
  };
  const blink = scene.time.addEvent({ delay: 450, loop: true, callback: () => { cursor = !cursor; draw(); } });
  draw();

  const press = (ch: string): void => {
    audio.tap();
    if (value.length < MAX_NAME) value += ch;
    draw();
  };
  const back = (): void => {
    audio.tap();
    value = value.slice(0, -1);
    draw();
  };

  const kw = 26, pitch = 28;
  ROWS.forEach((row, r) => {
    const y = 80 + r * 24;
    const extra = r === 3 ? 44 : 0; // DEL sits at the end of the bottom row
    const x0 = W / 2 - ((row.length - 1) * pitch + extra) / 2;
    [...row].forEach((ch, i) => button(x0 + i * pitch, y, kw, 21, ch, 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => press(ch)));
    if (r === 3) button(x0 + (row.length - 1) * pitch + 14 + 22, y, 40, 21, 'DEL', 0xb06a2a, 0xe8a46a, 0x703c18).on('pointerup', back);
  });
  button(W / 2, 176, 150, 21, 'SPACE', 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => press(' '));

  const finish = (fn: () => void): void => {
    window.removeEventListener('keydown', onKey);
    blink.remove();
    shown?.destroy();
    close();
    fn();
  };
  button(W / 2 - 78, 202, 100, 22, 'CANCEL', 0x6a3fb0, 0xa57be8, 0x44287a).on('pointerup', () => { audio.tap(); finish(opts.onCancel); });
  button(W / 2 + 78, 202, 100, 22, 'OK', 0x2b9a5a, 0x5fd18d, 0x186a3a).on('pointerup', () => { audio.tap(); finish(() => opts.onDone(cleanName(value))); });

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Backspace') back();
    else if (e.key === 'Enter') finish(() => opts.onDone(cleanName(value)));
    else if (e.key === 'Escape') finish(opts.onCancel);
    else if (/^[a-zA-Z0-9 ]$/.test(e.key)) press(e.key.toUpperCase());
  };
  window.addEventListener('keydown', onKey);
}
