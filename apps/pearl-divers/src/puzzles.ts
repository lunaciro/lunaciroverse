// Parents' puzzle settings: pick an age group, then switch single skills on or off and nudge their levels.
import type Phaser from 'phaser';
import { audio } from './audio';
import { W } from './data';
import { state, update } from './save';
import {
  AGE_GROUPS, LEVEL_BLURB, MAX_LEVEL, SKILL_IDS, SKILL_LABEL, enabledSkills, nudgeLevel, presetSkills, toggleSkill,
  type Age, type SkillId,
} from './skills';
import { overlay, panel, pixelText } from './ui';

/** "AGE 5+" or "CUSTOM", and how many skills are on: for the PARENTS menu. */
export const puzzleSummary = (): string =>
  `${state.age === 'custom' ? 'CUSTOM' : `AGE ${state.age}`}, ${enabledSkills(state.skills).length} OF ${SKILL_IDS.length} ON`;

const GREEN: [number, number, number] = [0x2b9a5a, 0x5fd18d, 0x186a3a];
const PURPLE: [number, number, number] = [0x6a3fb0, 0xa57be8, 0x44287a];
const GREY: [number, number, number] = [0x2a3a58, 0x3a4e72, 0x1a2640];
const BLUE: [number, number, number] = [0x2b6cb0, 0x63a4e8, 0x174a82];

export function openPuzzleSettings(scene: Phaser.Scene, onBack: () => void): void {
  const { keep, close } = overlay(scene);
  keep(scene.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.94).setDepth(200)).setInteractive();
  keep(panel(scene, 290, 216, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(W / 2, 120).setDepth(201));
  const left = W / 2 - 130;

  let dyn: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    dyn.push(o);
    return keep(o);
  };
  let selected: SkillId = enabledSkills(state.skills)[0];
  let note = '';

  const tile = (x: number, y: number, w: number, h: number, label: string, c: [number, number, number], onTap: (() => void | 'closed') | null, size = 1, color = 0xffffff): void => {
    const t = scene.add.container(x, y).setDepth(202);
    t.add(panel(scene, w, h, ...c));
    t.add(pixelText(scene, label, 0, 0, size, color, null));
    if (onTap) {
      t.setSize(w, h).setInteractive({ useHandCursor: true });
      t.on('pointerup', () => { audio.tap(); if (onTap() !== 'closed') render(); });
    }
    add(t);
  };

  /** Move a skill's level; any hand edit makes the age group 'custom'. */
  const nudge = (id: SkillId, by: number): void =>
    update((d) => {
      if (nudgeLevel(d.skills, id, by)) d.age = 'custom';
    });

  const render = (): void => {
    for (const o of dyn) o.destroy();
    dyn = [];
    // header: auto-levelling, title, back
    tile(left + 34, 26, 68, 18, state.auto ? 'AUTO: ON' : 'AUTO: OFF', state.auto ? GREEN : GREY, () => { update((d) => void (d.auto = !d.auto)); note = state.auto ? 'LEVELS RISE AND FALL WITH HOW SHE DOES' : 'LEVELS STAY WHERE YOU SET THEM'; });
    add(pixelText(scene, 'PUZZLES', W / 2, 26, 2, 0xffe14a)).setDepth(202);
    tile(W / 2 + 102, 26, 58, 18, 'BACK', GREEN, () => { close(); onBack(); return 'closed'; });

    // age groups set every skill at once
    add(pixelText(scene, 'AGE', left + 14, 48, 2, 0xffffff, null)).setDepth(202);
    AGE_GROUPS.forEach((a: Age, i) => {
      tile(left + 66 + i * 44, 48, 40, 20, a, state.age === a ? GREEN : BLUE, () => {
        update((d) => {
          d.skills = presetSkills(a);
          d.age = a;
        });
        selected = enabledSkills(state.skills)[0];
        note = '';
      }, 2);
    });
    if (state.age === 'custom') add(pixelText(scene, 'CUSTOM', W / 2 + 112, 48, 1, 0xffe14a, null)).setDepth(202);

    // one row per skill
    SKILL_IDS.forEach((id, i) => {
      const y = 70 + i * 18;
      const s = state.skills[id];
      const on = s.on;
      const name = add(pixelText(scene, SKILL_LABEL[id], 0, y, 2, id === selected ? 0xffe14a : on ? 0xffffff : 0x6a8ac0, null)).setDepth(202);
      name.x = left + name.width / 2;
      name.setSize(96, 16).setInteractive({ useHandCursor: true });
      name.on('pointerup', () => { selected = id; note = ''; render(); });
      tile(left + 130, y, 34, 16, on ? 'ON' : 'OFF', on ? GREEN : GREY, () => {
        let toggled = false;
        update((d) => {
          toggled = toggleSkill(d.skills, id);
          if (toggled) d.age = 'custom';
        });
        if (!toggled) { note = 'KEEP AT LEAST ONE SKILL ON'; return; }
        selected = id;
        note = '';
      });
      if (on) {
        tile(left + 168, y, 18, 16, '-', PURPLE, () => { nudge(id, -1); selected = id; note = ''; }, 2);
        for (let k = 1; k <= MAX_LEVEL; k++) {
          add(scene.add.rectangle(left + 188 + k * 9, y, 7, 10, k <= s.level ? 0xffe14a : 0x2a4a80).setDepth(202));
        }
        tile(left + 248, y, 18, 16, '+', PURPLE, () => { nudge(id, 1); selected = id; note = ''; }, 2);
      }
    });

    // what the selected skill asks at its level
    const sel = state.skills[selected];
    const line = note || (sel.on ? `${SKILL_LABEL[selected]} ${sel.level}: ${LEVEL_BLURB[selected][sel.level - 1]}` : `${SKILL_LABEL[selected]} IS OFF`);
    add(pixelText(scene, line, W / 2, 210, 1, note ? 0xffd0d0 : 0xbfe0ff, null)).setDepth(202);
  };
  render();
}
