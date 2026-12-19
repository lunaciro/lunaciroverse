// Parent menu: pick a voice, turn calm mode on, manage save slots, or start over.
// It opens only after holding the pearl counter AND solving the grown-ups math
// gate; erasing a save needs a second, fresh problem.
import type Phaser from 'phaser';
import { audio } from './audio';
import { SLOT_COUNT, copyToFreeSlot, exportSaves, getActiveSlot, importSaves, renameSlot, resetGame, slotSummaries, state, switchSlot, update } from './save';
import { settings, saveSettings } from './settings';
import { openNameEntry } from './keyboard';
import { DIVE_LENGTHS } from './rounds';
import { openPuzzleSettings, puzzleSummary } from './puzzles';
import { TOTAL_SPECIES } from './collection';
import { W } from './data';
import { openMathGate } from './gate';
import { overlay, panel, pixelText } from './ui';

export function openParentMenu(scene: Phaser.Scene, onReset: () => void): void {
  const { keep, close, button } = overlay(scene);
  const dim = keep(scene.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.94).setDepth(200));
  dim.setInteractive();
  keep(panel(scene, 290, 216, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(W / 2, 120).setDepth(201));
  keep(pixelText(scene, 'PARENTS', W / 2, 29, 3, 0xffe14a)).setDepth(202);

  // every setting is one row: what it is and what it does on the left, a button with its value on the right
  const left = W / 2 - 130;
  const vx = W / 2 + 86;
  const row = (y: number, name: string, blurb: () => string, value: () => string, fill: () => [number, number, number], onTap: () => void | 'closed'): void => {
    const nameT = keep(pixelText(scene, name, 0, y - 5, 1, 0xffffff, null)).setDepth(202);
    nameT.x = left + nameT.width / 2;
    let blurbT = keep(pixelText(scene, '', 0, y + 6, 1, 0xbfe0ff, null)).setDepth(202);
    const btn = button(vx, y, 84, 22, '', 0x6a3fb0, 0xa57be8, 0x44287a);
    const draw = (): void => {
      blurbT.destroy();
      blurbT = keep(pixelText(scene, blurb(), 0, y + 6, 1, 0xbfe0ff, null)).setDepth(202);
      blurbT.x = left + blurbT.width / 2;
      btn.removeAll(true);
      btn.add(panel(scene, 84, 22, ...fill()));
      btn.add(pixelText(scene, value(), 0, 0, 2, 0xffffff));
    };
    draw();
    btn.on('pointerup', () => {
      audio.tap();
      if (onTap() !== 'closed') draw();
    });
  };
  const purple: [number, number, number] = [0x6a3fb0, 0xa57be8, 0x44287a];
  const blue: [number, number, number] = [0x2b6cb0, 0x63a4e8, 0x174a82];
  const green: [number, number, number] = [0x2b9a5a, 0x5fd18d, 0x186a3a];

  // which puzzle skills she sees and how hard each is, per save (a screen of its own; BACK returns here)
  row(56, 'PUZZLES', puzzleSummary, () => 'OPEN', () => purple, () => {
    close();
    openPuzzleSettings(scene, () => openParentMenu(scene, onReset));
    return 'closed';
  });

  // how many puzzles in a dive (a pearl for every two)
  row(
    84, 'DIVE LENGTH',
    () => `${state.diveLength} PUZZLES, ${state.diveLength / 2} PEARLS`,
    () => String(state.diveLength),
    () => purple,
    () => {
      const i = DIVE_LENGTHS.indexOf(state.diveLength as (typeof DIVE_LENGTHS)[number]);
      update((d) => void (d.diveLength = DIVE_LENGTHS[(i + 1) % DIVE_LENGTHS.length]));
    },
  );

  // calm mode: no big sea creatures (shark, kraken) in the random events
  row(112, 'CALM MODE', () => 'NO BIG SHARKS OR KRAKENS', () => (settings.calm ? 'ON' : 'OFF'), () => (settings.calm ? green : [0x6a4a8a, 0x9a7ac0, 0x42285a]), () => {
    settings.calm = !settings.calm;
    saveSettings();
  });

  row(140, 'VOICE', () => 'TRY THE NEXT VOICE', () => 'NEXT', () => blue, () => { audio.nextVoice(); });

  // the save slots live one screen away; BACK from there returns here
  row(168, 'SAVES', () => 'SWITCH, RENAME, COPY, ERASE', () => 'OPEN', () => blue, () => {
    close();
    openSaves(scene, onReset, () => openParentMenu(scene, onReset));
    return 'closed';
  });

  keep(pixelText(scene, 'PUZZLES AND LENGTH ARE PER SAVE', W / 2, 188, 1, 0x8fb4ff, null)).setDepth(202);
  button(W / 2, 208, 200, 22, 'CLOSE', 0x2b9a5a, 0x5fd18d, 0x186a3a).on('pointerup', () => {
    audio.tap();
    close();
  });
}

/** Four save slots: tap one to play it (an empty slot starts a new game), or copy the current game. */
function openSaves(scene: Phaser.Scene, onSwitch: () => void, onBack: () => void): void {
  const { keep, close, button } = overlay(scene);
  const dim = keep(scene.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.94).setDepth(200));
  dim.setInteractive();
  keep(panel(scene, 290, 204, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(W / 2, 120).setDepth(201));
  keep(pixelText(scene, 'SAVES', W / 2, 30, 3, 0xffe14a)).setDepth(202);

  const active = getActiveSlot();
  const sums = slotSummaries();
  for (let i = 0; i < SLOT_COUNT; i++) {
    const y = 61 + i * 30;
    const s = sums[i];
    const isActive = i === active;
    const c = scene.add.container(W / 2, y).setDepth(202);
    c.add(
      isActive ? panel(scene, 262, 29, 0x2b9a5a, 0x5fd18d, 0x186a3a)
        : s ? panel(scene, 262, 29, 0x2b6cb0, 0x63a4e8, 0x174a82)
          : panel(scene, 262, 29, 0x10294a, 0x1a3a64, 0x0a1a30),
    );
    if (s?.locked) {
      c.add(pixelText(scene, `${i + 1}  NEWER GAME`, 0, 0, 2, 0xffd0d0, null));
    } else if (s) {
      // name on top, what is in the save underneath
      const name = pixelText(scene, s.name, 0, -5, 2, 0xffffff);
      name.x = -124 + name.width / 2;
      c.add(name);
      c.add(scene.add.image(-118, 9, 'pearl').setScale(0.7));
      c.add(pixelText(scene, String(s.pearls), -106 + (String(s.pearls).length * 6) / 2, 9, 1, 0xffe14a, null));
      c.add(scene.add.image(-62, 9, 'fish_clownfish').setScale(0.36));
      c.add(pixelText(scene, String(s.fish), -46 + (String(s.fish).length * 6) / 2, 9, 1, 0xffffff, null));
      c.add(scene.add.image(-12, 9, 'ico_book').setScale(0.55));
      c.add(pixelText(scene, `${s.found}/${TOTAL_SPECIES}`, 2 + (`${s.found}/${TOTAL_SPECIES}`.length * 6) / 2, 9, 1, 0xffffff, null));
    } else {
      c.add(pixelText(scene, `${i + 1}  EMPTY`, 0, 0, 2, 0x6a8ac0, null));
    }
    c.setSize(262, 29).setInteractive({ useHandCursor: true });
    keep(c);
    c.on('pointerup', () => {
      if (isActive) return;
      audio.tap();
      switchSlot(i);
      close();
      onSwitch();
    });
    if (s && !s.locked) {
      // RENAME: a small tile on the right of the row (sits above the row, so it gets the tap)
      const r = scene.add.container(W / 2 + 104, y).setDepth(204);
      r.add(panel(scene, 44, 21, 0x6a3fb0, 0xa57be8, 0x44287a));
      r.add(pixelText(scene, 'EDIT', 0, 0, 1, 0xffffff));
      r.setSize(44, 21).setInteractive({ useHandCursor: true });
      keep(r);
      r.on('pointerup', () => {
        audio.tap();
        close();
        openNameEntry(scene, {
          title: 'NAME THIS GAME',
          initial: s.custom ? s.name : '',
          onDone: (n) => { renameSlot(i, n); scene.game.events.emit('slotname'); openSaves(scene, onSwitch, onBack); },
          onCancel: () => openSaves(scene, onSwitch, onBack),
        });
      });
    }
  }

  const copyBtn = button(W / 2 - 54, 182, 160, 22, 'SAVE A COPY', 0x6a3fb0, 0xa57be8, 0x44287a);
  copyBtn.on('pointerup', () => {
    audio.tap();
    const slot = copyToFreeSlot();
    close();
    if (slot === null) {
      const note = pixelText(scene, 'NO EMPTY SLOT', W / 2, 120, 2, 0xffd0d0).setDepth(210).setScrollFactor(0);
      scene.tweens.add({ targets: note, alpha: 0, delay: 900, duration: 400, onComplete: () => { note.destroy(); openSaves(scene, onSwitch, onBack); } });
    } else {
      openSaves(scene, onSwitch, onBack);
    }
  });
  button(W / 2 + 96, 182, 66, 22, 'BACK', 0x2b9a5a, 0x5fd18d, 0x186a3a).on('pointerup', () => {
    audio.tap();
    close();
    onBack();
  });

  button(W / 2 + 85, 207, 84, 22, 'BACKUP', 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => {
    audio.tap();
    close();
    openBackup(scene, () => openSaves(scene, onSwitch, onBack));
  });

  button(W / 2 - 70, 207, 130, 22, 'START OVER', 0xb02a2a, 0xe86a6a, 0x701818).on('pointerup', () => {
    audio.tap();
    close();
    openMathGate(scene, {
      title: 'ERASE THIS SAVE?',
      blurb: 'SOLVE TO CONFIRM',
      okLabel: 'ERASE',
      danger: true,
      onPass: () => {
        resetGame();
        onSwitch();
      },
      onCancel: () => openSaves(scene, onSwitch, onBack),
    });
  });
}

/** Download every save to a file, or load one back. Loading never replaces a game already in a slot. */
function openBackup(scene: Phaser.Scene, onBack: () => void): void {
  const { keep, close, button } = overlay(scene);
  const dim = keep(scene.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.94).setDepth(200));
  dim.setInteractive();
  keep(panel(scene, 290, 204, 0x1b3a6a, 0x3a64a0, 0x10264a).setPosition(W / 2, 120).setDepth(201));
  keep(pixelText(scene, 'BACKUP', W / 2, 30, 3, 0xffe14a)).setDepth(202);
  keep(pixelText(scene, 'SAVE ALL GAMES TO A FILE,', W / 2, 62, 1, 0xbfe0ff, null)).setDepth(202);
  keep(pixelText(scene, 'OR LOAD THEM BACK FROM ONE.', W / 2, 74, 1, 0xbfe0ff, null)).setDepth(202);
  keep(pixelText(scene, 'LOADING NEVER REPLACES A GAME', W / 2, 92, 1, 0x8fb4ff, null)).setDepth(202);
  keep(pixelText(scene, 'THAT IS ALREADY IN A SLOT.', W / 2, 104, 1, 0x8fb4ff, null)).setDepth(202);

  let status: Phaser.GameObjects.Container | null = null;
  const say = (msg: string): void => {
    status?.destroy();
    status = keep(pixelText(scene, msg, W / 2, 132, 2, 0xffe14a)).setDepth(202);
  };

  button(W / 2, 162, 200, 22, 'SAVE TO FILE', 0x6a3fb0, 0xa57be8, 0x44287a).on('pointerup', () => {
    audio.tap();
    downloadSaves();
    say('FILE SAVED');
  });
  button(W / 2, 188, 200, 22, 'LOAD FROM FILE', 0x2b6cb0, 0x63a4e8, 0x174a82).on('pointerup', () => {
    audio.tap();
    pickSaveFile((text) => {
      const r = importSaves(text);
      if (!r.ok) return say('NOT A SAVE FILE');
      // restart at once so the game re-reads storage; a pause would let an autosave race the import
      if (r.loaded > 0) return location.reload();
      say(r.skipped > 0 ? 'NO ROOM OR TOO NEW' : 'NOTHING TO LOAD');
    });
  });
  button(W / 2, 214, 200, 18, 'BACK', 0x2b9a5a, 0x5fd18d, 0x186a3a).on('pointerup', () => {
    audio.tap();
    close();
    onBack();
  });
}

function downloadSaves(): void {
  const url = URL.createObjectURL(new Blob([exportSaves()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `pearl-divers-saves-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickSaveFile(onText: (text: string) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) void file.text().then(onText);
  };
  input.click();
}
