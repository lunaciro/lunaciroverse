import Phaser from 'phaser';
import { COLORS, COLOR_NAMES, OOPS, PRAISE, SHAPES, SPECIES, W, numWord } from '../data';
import {
  makeFreshRound, roundSig, midDiveShift, shiftLevel, planDive, PEARL_EVERY, fractionWords,
  type Round, type FindRound, type CountRound, type PatternRound, type AddRound, type SubRound, type MulRound, type DivRound,
  type FractionRound, type WordRound, type SidesRound,
  type FindColorRound, type FindShapeRound, type OddRound, type CompareRound, type NextNumberRound,
} from '../rounds';
import { adaptSkill, setupOf, skillOf, type SkillId } from '../skills';
import { audio } from '../audio';
import { FEEDS_PER_DIVE } from '../collection';
import { planEvent, type EventKind, type EventPlan } from '../eventplan';
import { playEvent } from '../events';
import { state, update } from '../save';
import { settings } from '../settings';
import { menuBar } from '../menubar';
import { subKey } from '../shopart';
import {
  PearlCounter, ambientBubbles, burst, fadeIn, fitScale, goto, homeButton, iconButton, panel, pixelText, sparkle, tileBg,
} from '../ui';

type Obj = Phaser.GameObjects.Container | Phaser.GameObjects.Image;

interface Bub {
  obj: Obj;
  baseX: number;
  baseY: number;
  baseScale: number;
  phase: number;
  correct: boolean;
  popped: boolean;
  value: string;
}

const CARD_Y = 66;
const recentRounds: string[] = []; // fingerprints of the last puzzles, so the same one doesn't keep coming back
let lastEvent: EventKind | null = null; // so the same event doesn't come two dives in a row
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export class DiveScene extends Phaser.Scene {
  private plan: string[] = [];
  private idx = 0;
  private len = 6; // puzzles in this dive (a parent setting)
  private round?: Round;
  private misses = 0;
  private missesLog: number[] = [];
  private locked = false;
  private bubbles: Bub[] = [];
  private promptLayer!: Phaser.GameObjects.Container;
  private counter!: PearlCounter;
  private card!: Phaser.GameObjects.Graphics;
  private sayDim: () => void = () => {};
  private progress: Phaser.GameObjects.Image[] = [];
  private sub!: Phaser.GameObjects.Image;
  private hintTween?: Phaser.Tweens.Tween;
  private hintArrow?: Phaser.GameObjects.Image;
  private speakText = '';
  private countDone = 0;
  private countDots: { x: number; y: number }[] = [];
  private qMark?: Phaser.GameObjects.Container;
  private qSlot?: { x: number; y: number };
  private fishIcons: Phaser.GameObjects.Image[] = [];
  private groupFish: Phaser.GameObjects.Image[][] = []; // compare round: the fish in each bubble
  private counting = false;
  private eventPlan: EventPlan | null = null; // at most one rare sea event per dive

  constructor() {
    super('Dive');
  }

  create(): void {
    this.plan = planDive(Math.random, state.diveLength, setupOf(state.skills));
    // debug/test hook: force a specific round order (window.__pearlPlan = ['findColor', ...])
    const forced = (window as unknown as { __pearlPlan?: string[] }).__pearlPlan;
    if (forced) this.plan = forced.slice();
    this.len = this.plan.length;
    this.idx = 0;
    // debug/test hook: window.__pearlEvent = 'shark' | 'kraken' | 'boat' | 'surprise' forces one at the first breather
    const forcedEvent = (window as unknown as { __pearlEvent?: EventKind }).__pearlEvent;
    this.eventPlan = forcedEvent ? { at: 1, kind: forcedEvent } : planEvent(settings.calm, lastEvent);
    this.missesLog = [];
    this.bubbles = [];
    this.progress = [];
    fadeIn(this);

    tileBg(this, 'bg_water', 120);
    ambientBubbles(this, 1);
    tileBg(this, 'bg_sand', 222, 5);

    this.sub = this.add.image(40, 190, subKey(this)).setScale(1.15).setDepth(8);
    this.tweens.add({ targets: this.sub, y: 184, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // prompt card + speaker (replays the spoken instruction)
    const card = panel(this, Math.min(W - 20, 460), 58, 0x1b5a8e, 0x4a9ad6, 0x103a60);
    card.setPosition(W / 2, CARD_Y).setDepth(20);
    this.card = card;
    this.promptLayer = this.add.container(0, 0).setDepth(22);
    // "say it again" (a speech bubble, not a speaker, so it isn't mistaken for mute); dimmed while muted
    const say = iconButton(this, Math.min(W - 22, W / 2 + 218), 46, 24, 18, 'ico_say', () => audio.speak(this.speakText), { fill: 0x2b6cb0 });
    say.setDepth(30).setAlpha(audio.muted ? 0.4 : 1);
    // a label so grown-ups know what the button does
    const sayX = Math.min(W - 22, W / 2 + 218);
    const sayLabel = this.add.container(0, 0).setDepth(30);
    sayLabel.add([pixelText(this, 'SAY IT', sayX - 8, 62, 1, 0xbfe3ff), pixelText(this, 'AGAIN', sayX - 8, 71, 1, 0xbfe3ff)]);
    sayLabel.setAlpha(audio.muted ? 0.4 : 1);
    this.sayDim = (): void => { say.setAlpha(audio.muted ? 0.4 : 1); sayLabel.setAlpha(audio.muted ? 0.4 : 1); };



    // HUD
    this.counter = new PearlCounter(this, 36, 26);
    this.counter.container.setDepth(40);
    const slots = Math.ceil(this.len / PEARL_EVERY);
    for (let i = 0; i < slots; i++) {
      this.progress.push(this.add.image(W - 26 - (slots - 1) * 18 + i * 18, 26, 'pearl').setScale(1.4).setAlpha(0.3).setDepth(40));
    }
    homeButton(this, () => goto(this, 'Tank')).setDepth(40);
    menuBar(this, () => goto(this, 'Tank'), () => {
      this.sayDim();
      if (!audio.muted) audio.speak(this.speakText);
    });

    this.time.delayedCall(450, () => this.startRound());
  }

  // ----------------------------------------------------------- round flow

  private startRound(): void {
    this.clearRound();
    this.locked = false;
    this.misses = 0;
    const kind = this.plan[this.idx];
    // the second half of a dive responds to how the first half went (see midDiveShift)
    const shift = this.idx >= this.len / 2 ? midDiveShift(this.missesLog.slice(0, this.len / 2)) : 0;
    const level = shiftLevel(state.skills[skillOf(kind as Round['kind'])].level, shift);
    const round = makeFreshRound(kind as Round['kind'], level, recentRounds);
    recentRounds.push(roundSig(round));
    if (recentRounds.length > 14) recentRounds.shift();
    this.round = round;
    switch (round.kind) {
      case 'findNumber':
      case 'findLetter': this.showFind(round); break;
      case 'count': this.showCount(round); break;
      case 'pattern':
      case 'patternShape': this.showPattern(round); break;
      case 'add':
      case 'sub': this.showAdd(round); break;
      case 'mul': this.showMul(round); break;
      case 'div': this.showDiv(round); break;
      case 'fraction': this.showFraction(round); break;
      case 'word': this.showWord(round); break;
      case 'sides': this.showSides(round); break;
      case 'findColor': this.showFindColor(round); break;
      case 'findShape': this.showFindShape(round); break;
      case 'oddOne': this.showOdd(round); break;
      case 'compare': this.showCompare(round); break;
      case 'nextNumber': this.showNext(round); break;
    }
  }

  private clearRound(): void {
    this.promptLayer.removeAll(true);
    for (const b of this.bubbles) b.obj.destroy();
    this.bubbles = [];
    this.hintTween?.stop();
    this.hintTween = undefined;
    this.hintArrow?.destroy();
    this.hintArrow = undefined;
    this.fishIcons = [];
    this.groupFish = [];
    this.qMark = undefined;
    this.qSlot = undefined;
    this.counting = false;
    this.countDone = 0;
    this.countDots = [];
  }

  private say(text: string, delay = 350): void {
    this.speakText = text;
    this.time.delayedCall(delay, () => audio.speak(text));
  }

  private nextRound(): void {
    this.missesLog.push(this.misses);
    this.idx++;
    if (this.idx >= this.len) this.finishDive();
    else this.interlude(() => this.startRound());
  }

  /**
   * A short, calm breather between puzzles: the sub cruises along while a sea creature swims past and
   * is named out loud. Not skippable on purpose: it slows the pace down. The halfway one is a bit longer.
   */
  private interlude(done: () => void): void {
    this.clearRound();
    const halfway = this.idx === this.len / 2;
    const ev = this.eventPlan && this.eventPlan.at === this.idx ? this.eventPlan : null;
    let dur = halfway ? 4200 : 2800;
    this.tweens.add({ targets: this.card, alpha: 0, duration: 250 });

    if (ev) {
      // the one rare event of this dive replaces the usual passing fish
      this.eventPlan = null;
      lastEvent = ev.kind;
      const run = playEvent(this, ev.kind);
      dur = run.ms;
      this.time.delayedCall(600, () => audio.speak(run.intro));
      this.time.delayedCall(dur - 1900, () => audio.speak(run.outro));
    } else {
      const sp = pick(SPECIES.filter((s) => s.swim !== 'sand'));
      const key = `fish_${sp.id}`;
      const y = 96 + Math.random() * 56;
      const fish = this.add.image(W + 70, y, key).setFlipX(true).setDepth(9).setScale(fitScale(this, key, 80, 48, 2.4, 0.8));
      this.tweens.add({ targets: fish, x: -90, duration: dur + 600, ease: 'Sine.inOut', onComplete: () => fish.destroy() });
      this.tweens.add({ targets: fish, y: y - 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const line = `${halfway ? 'Halfway there! ' : ''}Look, a ${sp.name}!`;
      this.time.delayedCall(500, () => audio.speak(line));
    }

    // the sub glides forward, then settles back to where the next puzzle expects it
    this.tweens.add({ targets: this.sub, x: W * 0.36, duration: 900, ease: 'Sine.inOut' });
    this.tweens.add({ targets: this.sub, x: 40, duration: 600, delay: dur - 700, ease: 'Sine.inOut' });
    if (halfway) sparkle(this, W / 2, 100, 10);

    this.time.delayedCall(dur, () => {
      this.tweens.add({ targets: this.card, alpha: 1, duration: 250 });
      done();
    });
  }

  private finishDive(): void {
    if (state.auto) {
      // each skill moves on its own, from the puzzles it was asked in this dive
      const bySkill = new Map<SkillId, number[]>();
      this.plan.forEach((kind, i) => {
        const id = skillOf(kind as Round['kind']);
        bySkill.set(id, [...(bySkill.get(id) ?? []), this.missesLog[i] ?? 0]);
      });
      update((d) => {
        for (const [id, misses] of bySkill) d.skills[id] = adaptSkill(d.skills[id], misses);
      });
    }
    update((d) => {
      d.dives++;
      d.feedsLeft = FEEDS_PER_DIVE; // hungry again after a dive
    });
    this.clearRound();
    audio.fanfare();
    audio.speak('You finished your dive! Great job!');
    sparkle(this, W / 2, 110, 14);
    this.tweens.add({ targets: this.sub, x: W + 10, duration: 1400, delay: 500, ease: 'Quad.in', onStart: () => audio.whoosh() });
    this.time.delayedCall(1900, () => goto(this, 'Catch'));
  }

  // --------------------------------------------------------- bubble helpers

  private glyphBubble(x: number, y: number, label: string, scale: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(15);
    c.add(this.add.image(0, 0, 'bubble'));
    c.add(pixelText(this, label, 0, 1, label.length > 1 ? 3 : 4, 0xffffff, 0x1b3f78));
    c.setSize(58, 58).setScale(scale);
    c.setInteractive({ useHandCursor: true });
    return c;
  }

  private addBub(obj: Obj, x: number, y: number, scale: number, value: string, correct: boolean): Bub {
    const b: Bub = { obj, baseX: x, baseY: y, baseScale: scale, phase: Math.random() * 6, correct, popped: false, value };
    this.bubbles.push(b);
    return b;
  }

  private rowPositions(n: number): { x: number; y: number }[] {
    const spacing = n <= 1 ? 0 : Math.min(84 + (W - 320) * 0.3, (W - 88) / (n - 1));
    return Array.from({ length: n }, (_, i) => ({
      x: W / 2 + (i - (n - 1) / 2) * spacing,
      y: 150 + (i % 2 ? 14 : -14),
    }));
  }

  private choiceScale(n: number): number {
    return n <= 3 ? 1.25 : n === 4 ? 1.1 : 1.0;
  }

  private popBub(b: Bub): void {
    b.popped = true;
    audio.pop();
    burst(this, b.obj.x, b.obj.y, 8);
    this.tweens.add({
      targets: b.obj, scale: b.baseScale * 1.5, alpha: 0, duration: 140,
      onComplete: () => b.obj.setVisible(false),
    });
  }

  private wrong(b: Bub): void {
    this.misses++;
    audio.wrong();
    audio.speak(pick(OOPS));
    this.tweens.add({ targets: b.obj, x: b.obj.x + 5, duration: 55, yoyo: true, repeat: 3, onComplete: () => (b.obj.x = b.baseX) });
    this.tweens.add({ targets: this.sub, angle: { from: -5, to: 5 }, duration: 80, yoyo: true, repeat: 2, onComplete: () => this.sub.setAngle(0) });
    if (this.misses >= 2) this.hint();
    if ((this.round?.kind === 'add' || this.round?.kind === 'sub') && this.misses >= 1) this.countFish();
    if (this.round?.kind === 'compare' && this.misses >= 1) this.countGroups();
  }

  private hint(): void {
    if (this.hintTween) return;
    const c = this.bubbles.find((b) => b.correct && !b.popped);
    if (!c) return;
    this.hintTween = this.tweens.add({
      targets: c.obj, scale: c.baseScale * 1.18, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.inOut',
    });
    this.hintArrow = this.add.image(c.baseX, c.baseY - 42, 'arrow').setScale(2).setDepth(30);
    this.tweens.add({ targets: this.hintArrow, y: c.baseY - 36, duration: 350, yoyo: true, repeat: -1 });
  }

  /** Round solved: reward pearl, praise, move on. */
  private solved(x: number, y: number, praise: string): void {
    this.locked = true;
    this.hintTween?.stop();
    this.hintArrow?.destroy();
    audio.good();
    audio.speak(`${pick(PRAISE)} ${praise}`);
    this.tweens.add({ targets: this.sub, y: this.sub.y - 12, duration: 160, yoyo: true });
    // praise after every puzzle, but a pearl only every PEARL_EVERY puzzles
    const done = this.idx + 1;
    const earnsPearl = done % PEARL_EVERY === 0;
    if (earnsPearl) this.flyPearl(x, y);
    const slot = this.progress[Math.floor(this.idx / PEARL_EVERY)];
    if (slot) {
      if (earnsPearl) this.tweens.add({ targets: slot, alpha: 1, scale: 2.2, duration: 220, yoyo: true, onComplete: () => slot.setScale(1.4) });
      else this.tweens.add({ targets: slot, alpha: 0.6, duration: 220 }); // half-lit: one more puzzle for the pearl
    }
    this.time.delayedCall(1500, () => this.nextRound());
  }

  private flyPearl(x: number, y: number): void {
    update((d) => void d.pearls++);
    audio.coin();
    const p = this.add.image(x, y, 'pearl').setScale(2.4).setDepth(60);
    this.tweens.add({
      targets: p, y: y - 14, duration: 260, ease: 'Back.out',
      onComplete: () => this.tweens.add({
        targets: p, x: this.counter.worldX, y: this.counter.worldY, scale: 1.3, duration: 520, ease: 'Quad.inOut',
        onComplete: () => {
          p.destroy();
          this.counter.setValue(state.pearls);
          this.counter.bump();
        },
      }),
    });
  }

  // ----------------------------------------------------------------- rounds

  private showFind(r: FindRound): void {
    this.promptLayer.add(pixelText(this, r.target, W / 2, CARD_Y, 5, 0xffe14a));
    const n = r.choices.length;
    const s = this.choiceScale(n);
    this.rowPositions(n).forEach((p, i) => {
      const v = r.choices[i];
      const obj = this.glyphBubble(p.x, p.y, v, s);
      const b = this.addBub(obj, p.x, p.y, s, v, v === r.target);
      obj.on('pointerdown', () => this.tapChoice(b, () => {
        this.popBub(b);
        this.solved(p.x, p.y, r.kind === 'findNumber' ? numWord(Number(r.target)) + '!' : `${r.target}!`);
      }));
    });
    this.say(r.kind === 'findNumber' ? `Pop the number ${numWord(Number(r.target))}!` : `Pop the letter ${r.target}!`);
  }

  private tapChoice(b: Bub, onRight: () => void): void {
    if (this.locked || b.popped) return;
    if (b.correct) onRight();
    else this.wrong(b);
  }

  private showCount(r: CountRound): void {
    this.promptLayer.add(pixelText(this, String(r.target), W / 2 - 108, CARD_Y, 5, 0xffe14a));
    // progress dots
    const rows = r.target > 5 ? 2 : 1;
    const perRow = Math.ceil(r.target / rows);
    this.countDots = [];
    for (let i = 0; i < r.target; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const x = W / 2 - 50 + col * 24;
      const y = rows === 1 ? CARD_Y : CARD_Y - 12 + row * 24;
      this.countDots.push({ x, y });
      this.promptLayer.add(this.add.image(x, y, 'mbub').setScale(2.2));
    }
    // scattered bubbles
    const s = r.bubbles > 8 ? 0.85 : 1;
    const pts: { x: number; y: number }[] = [];
    let guard = 0;
    while (pts.length < r.bubbles && guard++ < 600) {
      const p = { x: 30 + Math.random() * (W - 60), y: 108 + Math.random() * 82 };
      const nearSub = p.x < 96 && p.y > 150;
      if (!nearSub && pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 50 * s)) pts.push(p);
    }
    pts.forEach((p) => {
      const img = this.add.image(p.x, p.y, 'bubble').setScale(s).setDepth(15);
      img.setInteractive(new Phaser.Geom.Circle(24, 24, 27), Phaser.Geom.Circle.Contains);
      const b = this.addBub(img, p.x, p.y, s, '', true);
      img.on('pointerdown', () => {
        if (this.locked || b.popped) return;
        this.popBub(b);
        this.countDone++;
        audio.tick(this.countDone);
        audio.speak(numWord(this.countDone));
        const d = this.countDots[this.countDone - 1];
        if (d) {
          const pearl = this.add.image(d.x, d.y, 'pearl').setScale(0.6);
          this.promptLayer.add(pearl);
          this.tweens.add({ targets: pearl, scale: 1.7, duration: 200, ease: 'Back.out' });
        }
        if (this.countDone === r.target) {
          this.locked = true;
          for (const o of this.bubbles) {
            if (o.popped) continue;
            this.tweens.add({ targets: o.obj, y: o.obj.y - 40, alpha: 0, duration: 600, delay: 400 });
          }
          this.time.delayedCall(500, () => {
            this.locked = false;
            this.solved(p.x, p.y, `${numWord(r.target)}!`);
          });
        }
      });
    });
    this.say(`Pop ${numWord(r.target)} ${r.target === 1 ? 'bubble' : 'bubbles'}!`);
  }

  // ---- colors, shapes and "which is different" -------------------------

  private tintOf(colorIdx: number): number {
    return Phaser.Display.Color.HexStringToColor(COLORS[colorIdx]).color;
  }

  /** A bubble with a (tinted) shape inside. */
  private shapeBubble(x: number, y: number, shape: number, color: number, scale: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(15);
    c.add(this.add.image(0, 0, 'bubble'));
    c.add(this.add.image(0, 1, `shape_${SHAPES[shape]}`).setTint(this.tintOf(color)).setScale(0.95));
    c.setSize(58, 58).setScale(scale);
    c.setInteractive({ useHandCursor: true });
    return c;
  }

  /** A solid colored orb (no bubble) for color rounds. */
  private gemToken(x: number, y: number, color: number, scale: number): Phaser.GameObjects.Image {
    const img = this.add.image(x, y, `gem_${color}`).setScale(scale).setDepth(15);
    img.setInteractive(new Phaser.Geom.Circle(18, 18, 20), Phaser.Geom.Circle.Contains);
    return img;
  }

  /** Lay out tappable choices in a row; `answer` is the correct choice value. */
  private addChoices(
    choices: number[],
    answer: number,
    make: (value: number, x: number, y: number, scale: number) => Obj,
    onRight: (b: Bub, x: number, y: number, value: number) => void,
  ): void {
    const n = choices.length;
    const s = this.choiceScale(n);
    this.rowPositions(n).forEach((p, i) => {
      const value = choices[i];
      const obj = make(value, p.x, p.y, s);
      const b = this.addBub(obj, p.x, p.y, s, String(value), value === answer);
      b.baseScale = obj.scale; // gems are drawn a little larger than the row scale
      obj.on('pointerdown', () => this.tapChoice(b, () => onRight(b, p.x, p.y, value)));
    });
  }

  private showFindColor(r: FindColorRound): void {
    this.promptLayer.add(this.add.image(W / 2, CARD_Y, `gem_${r.target}`).setScale(1.15));
    this.addChoices(
      r.choices, r.target,
      (v, x, y, s) => this.gemToken(x, y, v, s * 1.2),
      (b, x, y) => {
        this.popBub(b);
        this.solved(x, y, `${COLOR_NAMES[r.target]}!`);
      },
    );
    this.say(`Pop the ${COLOR_NAMES[r.target]} one!`);
  }

  private showFindShape(r: FindShapeRound): void {
    this.promptLayer.add(this.add.image(W / 2, CARD_Y, `shape_${SHAPES[r.target]}`).setTint(this.tintOf(r.tint)).setScale(1.55));
    this.addChoices(
      r.choices, r.target,
      (v, x, y, s) => this.shapeBubble(x, y, v, r.tint, s),
      (b, x, y) => {
        this.popBub(b);
        this.solved(x, y, `${SHAPES[r.target]}!`);
      },
    );
    this.say(`Pop the ${SHAPES[r.target]}!`);
  }

  private showOdd(r: OddRound): void {
    this.promptLayer.add(pixelText(this, '?', W / 2, CARD_Y, 5, 0xffe14a));
    const idx = r.items.map((_, i) => i);
    this.addChoices(
      idx, r.odd,
      (i, x, y, s) => this.shapeBubble(x, y, r.items[i].shape, r.items[i].color, s),
      (b, x, y) => {
        this.popBub(b);
        this.solved(x, y, 'That one is different!');
      },
    );
    this.say('Which one is different?');
  }

  private showPattern(r: PatternRound): void {
    const isShape = r.kind === 'patternShape';
    const slots = r.shown.length + 1;
    // few items now, so draw them big: 1.0 for short patterns, shrinking only if needed
    const gap = Math.min(46 + (W - 320) * 0.1, (W - 88) / slots);
    const sc = Math.min(1, (0.7 * gap) / 31);
    const x0 = W / 2 - ((slots - 1) * gap) / 2;
    const finalScale = isShape ? sc * 1.15 : sc;
    const item = (v: number, x: number, y: number): Phaser.GameObjects.Image =>
      isShape
        ? this.add.image(x, y, `shape_${SHAPES[v]}`).setTint(this.tintOf(r.tint)).setScale(finalScale)
        : this.add.image(x, y, `gem_${v}`).setScale(finalScale);
    r.shown.forEach((c, i) => {
      this.promptLayer.add(item(c, x0 + i * gap, CARD_Y));
    });
    const qx = x0 + (slots - 1) * gap;
    this.qSlot = { x: qx, y: CARD_Y };
    const box = this.add.graphics();
    const half = 17 * sc + 3;
    box.lineStyle(2, 0xffffff, 0.9).strokeRect(qx - half, CARD_Y - half, half * 2, half * 2);
    this.promptLayer.add(box);
    this.qMark = pixelText(this, '?', qx, CARD_Y, sc > 0.9 ? 3 : 2, 0xffe14a);
    this.promptLayer.add(this.qMark);
    this.tweens.add({ targets: this.qMark, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });

    this.addChoices(
      r.choices, r.answer,
      (v, x, y, s) => (isShape ? this.shapeBubble(x, y, v, r.tint, s) : this.gemToken(x, y, v, s * 1.2)),
      (b, x, y, v) => {
        this.popBub(b);
        this.qMark?.setVisible(false);
        if (this.qSlot) {
          const fill = item(v, this.qSlot.x, this.qSlot.y).setScale(0.2);
          this.promptLayer.add(fill);
          this.tweens.add({ targets: fill, scale: finalScale, duration: 250, ease: 'Back.out' });
        }
        this.solved(x, y, `${isShape ? SHAPES[v] : COLOR_NAMES[v]}!`);
      },
    );
    // read the pattern out loud, then ask: "red. blue. red. What comes next?"
    const words = r.shown.map((v) => (isShape ? SHAPES[v] : COLOR_NAMES[v]));
    this.say(`${words.join('. ')}. What comes next?`);
  }

  /** Add or take away. Small numbers are drawn as fish; bigger ones are just the sum. */
  private showAdd(r: AddRound | SubRound): void {
    const isAdd = r.kind === 'add';
    const sign = isAdd ? '+' : '-';
    const word = isAdd ? 'plus' : 'take away';
    if (r.a > 9 || r.b > 9 || (isAdd && r.a + r.b > 10)) {
      this.showEquation(`${r.a} ${sign} ${r.b}`, r.answer, r.choices.map(Number), `${numWord(r.a)} ${word} ${numWord(r.b)}. What is the answer?`, `${numWord(r.a)} ${word} ${numWord(r.b)} is ${numWord(r.answer)}!`);
      return;
    }
    const sc = 0.78;
    const iw = 23;
    const ih = 16;
    const colsA = Math.ceil(r.a / 3);
    const colsB = Math.ceil(r.b / 3);
    const wA = colsA * iw;
    const wB = colsB * iw;
    const gapW = 14;
    const signW = 15;
    const total = wA + gapW + signW + gapW + wB + gapW + signW + gapW + signW;
    let x = W / 2 - total / 2;

    const place = (n: number, startX: number, key: string, counted = true) => {
      const rows = Math.min(3, n);
      for (let i = 0; i < n; i++) {
        const col = Math.floor(i / 3);
        const row = i % 3;
        const px = startX + col * iw + iw / 2;
        const py = CARD_Y - ((rows - 1) * ih) / 2 + row * ih;
        const img = this.add.image(px, py, key).setScale(sc).setFlipX(true);
        img.setInteractive(new Phaser.Geom.Rectangle(-4, -4, img.width + 8, img.height + 8), Phaser.Geom.Rectangle.Contains);
        img.on('pointerdown', () => this.countFish());
        this.promptLayer.add(img);
        if (counted) this.fishIcons.push(img);
      }
    };
    place(r.a, x, 'fish_blue');
    x += wA + gapW;
    this.promptLayer.add(pixelText(this, sign, x + signW / 2, CARD_Y, 3, 0xffffff));
    x += signW + gapW;
    place(r.b, x, 'fish_red', isAdd); // taking away: tapping counts only the fish you start with
    x += wB + gapW;
    this.promptLayer.add(pixelText(this, '=', x + signW / 2, CARD_Y, 3, 0xffffff));
    x += signW + gapW;
    this.qSlot = { x: x + signW / 2, y: CARD_Y };
    this.qMark = pixelText(this, '?', this.qSlot.x, CARD_Y, 3, 0xffe14a);
    this.promptLayer.add(this.qMark);
    this.tweens.add({ targets: this.qMark, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });

    const n = r.choices.length;
    const s = this.choiceScale(n);
    this.rowPositions(n).forEach((p, i) => {
      const v = String(r.choices[i]);
      const obj = this.glyphBubble(p.x, p.y, v, s);
      const b = this.addBub(obj, p.x, p.y, s, v, v === String(r.answer));
      obj.on('pointerdown', () => this.tapChoice(b, () => {
        this.popBub(b);
        if (this.qMark && this.qSlot) {
          this.qMark.setVisible(false);
          const num = pixelText(this, String(r.answer), this.qSlot.x, CARD_Y, 3, 0x7dffa0);
          this.promptLayer.add(num);
        }
        this.solved(p.x, p.y, `${numWord(r.a)} ${word} ${numWord(r.b)} is ${numWord(r.answer)}!`);
      }));
    });
    this.say(isAdd ? `${numWord(r.a)} fish plus ${numWord(r.b)} fish. How many fish in all?` : `${numWord(r.a)} fish, take away ${numWord(r.b)}. How many are left?`);
  }

  /** A sum written out big (no pictures): `expr = ?`, then number bubbles to pop. */
  private showEquation(expr: string, answer: number, choices: number[], ask: string, praise: string): void {
    const size = expr.length + 4 <= 9 ? 4 : expr.length + 4 <= 12 ? 3 : 2;
    const left = pixelText(this, `${expr} =`, 0, CARD_Y, size, 0xffffff);
    const q = pixelText(this, '?', 0, CARD_Y, size, 0xffe14a);
    const gap = 6 * size;
    const total = left.width + gap + q.width;
    left.x = W / 2 - total / 2 + left.width / 2;
    q.x = W / 2 + total / 2 - q.width / 2;
    this.promptLayer.add(left);
    this.promptLayer.add(q);
    this.qMark = q;
    this.qSlot = { x: q.x, y: CARD_Y };
    this.tweens.add({ targets: q, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
    this.addChoices(
      choices, answer,
      (v, x, y, s) => this.glyphBubble(x, y, String(v), s),
      (b, x, y, v) => {
        this.popBub(b);
        this.qMark?.setVisible(false);
        this.promptLayer.add(pixelText(this, String(v), q.x, CARD_Y, size, 0x7dffa0));
        this.solved(x, y, praise);
      },
    );
    this.say(ask);
  }

  private showMul(r: MulRound): void {
    this.showEquation(`${r.a} X ${r.b}`, r.answer, r.choices, `${numWord(r.a)} times ${numWord(r.b)}. What is the answer?`, `${numWord(r.a)} times ${numWord(r.b)} is ${numWord(r.answer)}!`);
  }

  private showDiv(r: DivRound): void {
    this.showEquation(`${r.a} ÷ ${r.b}`, r.answer, r.choices, `${numWord(r.a)} divided by ${numWord(r.b)}. What is the answer?`, `${numWord(r.a)} divided by ${numWord(r.b)} is ${numWord(r.answer)}!`);
  }

  private showFraction(r: FractionRound): void {
    const word = fractionWords(r.den);
    this.showEquation(`1/${r.den} OF ${r.n}`, r.answer, r.choices, `What is ${word} of ${numWord(r.n)}?`, `${word} of ${numWord(r.n)} is ${numWord(r.answer)}!`);
  }

  /** A word with one letter missing: pop the letter that finishes it. */
  private showWord(r: WordRound): void {
    const n = r.word.length;
    const gap = Math.min(34, (W - 70) / n);
    const x0 = W / 2 - ((n - 1) * gap) / 2;
    const size = gap >= 30 ? 4 : 3;
    [...r.word].forEach((ch, i) => {
      const x = x0 + i * gap;
      if (i === r.gap) {
        this.qSlot = { x, y: CARD_Y };
        const box = this.add.graphics();
        box.lineStyle(2, 0xffffff, 0.9).strokeRect(x - gap / 2 + 2, CARD_Y - 21, gap - 4, 42);
        this.promptLayer.add(box);
        this.qMark = pixelText(this, '?', x, CARD_Y, 3, 0xffe14a);
        this.promptLayer.add(this.qMark);
        this.tweens.add({ targets: this.qMark, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
      } else {
        this.promptLayer.add(pixelText(this, ch, x, CARD_Y, size, 0xffffff));
      }
    });
    const nCh = r.choices.length;
    const s = this.choiceScale(nCh);
    this.rowPositions(nCh).forEach((p, i) => {
      const v = r.choices[i];
      const obj = this.glyphBubble(p.x, p.y, v, s);
      const b = this.addBub(obj, p.x, p.y, s, v, v === r.answer);
      obj.on('pointerdown', () => this.tapChoice(b, () => {
        this.popBub(b);
        this.qMark?.setVisible(false);
        if (this.qSlot) this.promptLayer.add(pixelText(this, v, this.qSlot.x, CARD_Y, size, 0x7dffa0));
        this.solved(p.x, p.y, `${r.word.toLowerCase()}!`);
      }));
    });
    // the little ones hear the whole word; older kids read it themselves
    this.say(r.word.length <= 3 ? `The word is ${r.word.toLowerCase()}. Which letter is missing?` : 'Which letter is missing?');
  }

  /** Count the corners (or sides) of a shape. */
  private showSides(r: SidesRound): void {
    const name = SHAPES[r.shape];
    this.promptLayer.add(this.add.image(W / 2 - 74, CARD_Y, `shape_${name}`).setTint(0x7dc4ff).setScale(1.5));
    this.promptLayer.add(pixelText(this, `${r.ask.toUpperCase()}?`, W / 2 + 34, CARD_Y, 3, 0xffe14a));
    this.addChoices(
      r.choices, r.answer,
      (v, x, y, s) => this.glyphBubble(x, y, String(v), s),
      (b, x, y, v) => {
        this.popBub(b);
        this.solved(x, y, v === 0 ? `a circle has no ${r.ask}!` : `a ${name} has ${numWord(v)} ${r.ask}!`);
      },
    );
    this.say(`How many ${r.ask} does this ${name} have?`);
  }

  /** Which has more (or fewer)? Two bubbles full of fish; pop the right one. */
  private showCompare(r: CompareRound): void {
    const word = r.ask === 'more' ? 'MORE' : 'FEWER';
    this.promptLayer.add(pixelText(this, word, W / 2, CARD_Y, r.ask === 'more' ? 5 : 4, 0xffe14a));
    const bs = 1.9; // bubble size
    const xs = [W / 2 - 86, W / 2 + 86];
    this.groupFish = [];
    r.counts.forEach((n, side) => {
      const cx = xs[side];
      const cy = 148;
      const c = this.add.container(cx, cy).setDepth(15);
      c.add(this.add.image(0, 0, 'bubble').setScale(bs));
      const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      const cw = 26;
      const ch = 19;
      const fish: Phaser.GameObjects.Image[] = [];
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? n - row * cols : cols; // centre a short last row
        const col = i - row * cols;
        const img = this.add.image((col - (inRow - 1) / 2) * cw, (row - (rows - 1) / 2) * ch, 'fish_blue').setScale(0.72).setFlipX(true);
        c.add(img);
        fish.push(img);
      }
      this.groupFish.push(fish);
      c.setSize(92, 92).setInteractive({ useHandCursor: true });
      const b = this.addBub(c, cx, cy, 1, String(n), side === r.answer);
      c.on('pointerdown', () => this.tapChoice(b, () => {
        this.popBub(b);
        const [more, less] = r.counts[0] > r.counts[1] ? r.counts : [r.counts[1], r.counts[0]];
        this.solved(cx, cy, r.ask === 'more' ? `${numWord(more)} is more than ${numWord(less)}!` : `${numWord(less)} is fewer than ${numWord(more)}!`);
      }));
    });
    this.say(r.ask === 'more' ? 'Which has more fish? Pop the bubble with more!' : 'Which has fewer fish? Pop the bubble with fewer!');
  }

  /** After a miss: count each group out loud, left then right. */
  private countGroups(): void {
    if (this.counting || this.locked) return;
    this.counting = true;
    let t = 0;
    this.groupFish.forEach((fish) => {
      fish.forEach((img, i) => {
        this.time.delayedCall(t + i * 600, () => {
          if (!img.active) return;
          audio.tick(i);
          audio.speak(numWord(i + 1));
          this.tweens.add({ targets: img, y: img.y - 4, scale: 0.9, duration: 140, yoyo: true });
        });
      });
      t += fish.length * 600 + 700;
    });
    this.time.delayedCall(t, () => (this.counting = false));
  }

  /** A run of numbers with one hidden: 1, 2, ?, 4. */
  private showNext(r: NextNumberRound): void {
    const slots = r.seq.length;
    const size = r.seq.some((v) => v >= 10) ? 3 : 4; // two-digit numbers are drawn a size smaller so they do not touch
    const gap = Math.min(54 + (W - 320) * 0.1, (W - 88) / slots);
    const x0 = W / 2 - ((slots - 1) * gap) / 2;
    r.seq.forEach((v, i) => {
      const x = x0 + i * gap;
      if (i === r.gap) {
        this.qSlot = { x, y: CARD_Y };
        const box = this.add.graphics();
        box.lineStyle(2, 0xffffff, 0.9).strokeRect(x - 19, CARD_Y - 21, 38, 42);
        this.promptLayer.add(box);
        this.qMark = pixelText(this, '?', x, CARD_Y, 3, 0xffe14a);
        this.promptLayer.add(this.qMark);
        this.tweens.add({ targets: this.qMark, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
      } else {
        this.promptLayer.add(pixelText(this, String(v), x, CARD_Y, size, 0xffffff));
      }
    });
    this.addChoices(
      r.choices, r.answer,
      (v, x, y, s) => this.glyphBubble(x, y, String(v), s),
      (b, x, y, v) => {
        this.popBub(b);
        this.qMark?.setVisible(false);
        if (this.qSlot) this.promptLayer.add(pixelText(this, String(v), this.qSlot.x, CARD_Y, size, 0x7dffa0));
        this.solved(x, y, `${numWord(v)}!`);
      },
    );
    const words = r.seq.map((v, i) => (i === r.gap ? 'blank' : numWord(v)));
    this.say(r.gap === slots - 1
      ? `${words.slice(0, -1).join('. ')}. What comes next?`
      : `${words.join('. ')}. What number is missing?`);
  }

  /** Tap a fish to count them all out loud, one at a time. */
  private countFish(): void {
    if (this.counting || this.locked) return;
    this.counting = true;
    const icons = this.fishIcons.slice();
    icons.forEach((img, i) => {
      this.time.delayedCall(i * 650, () => {
        if (!img.active) return;
        audio.tick(i);
        audio.speak(numWord(i + 1));
        this.tweens.add({ targets: img, y: img.y - 5, scale: 1.1, duration: 140, yoyo: true });
      });
    });
    this.time.delayedCall(icons.length * 650 + 200, () => (this.counting = false));
  }

  update(time: number): void {
    for (const b of this.bubbles) {
      if (b.popped || !b.obj.active) continue;
      if (this.hintTween && b.correct) continue;
      b.obj.x = b.baseX + Math.sin(time / 900 + b.phase) * 4;
      b.obj.y = b.baseY + Math.cos(time / 700 + b.phase) * 5;
    }
  }

  /** Test helper: answer the current round correctly. */
  debugSolve(): void {
    const r = this.round;
    if (!r || this.locked) return;
    if (r.kind === 'count') {
      this.bubbles.filter((b) => !b.popped).slice(0, r.target).forEach((b) => b.obj.emit('pointerdown'));
    } else {
      this.bubbles.find((b) => b.correct)?.obj.emit('pointerdown');
    }
  }

  debugWrong(): void {
    const b = this.bubbles.find((q) => !q.correct && !q.popped);
    b?.obj.emit('pointerdown');
  }

  get debugRound(): Round | undefined {
    return this.round;
  }
}
