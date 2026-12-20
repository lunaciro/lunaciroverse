import Phaser from 'phaser';
import { TILE_W, W, decorById, outfitById, speciesById, type Species } from '../data';
import { audio } from '../audio';
import { state, update } from '../save';
import { menuBar } from '../menubar';
import { goalInfo, pearlsToGo } from '../goal';
import { decorKey, outfitPose, subKey } from '../shopart';
import { tankScreens } from '../collection';
import { PearlCounter, burst, fadeIn, fitScale, goto, iconButton, panel, pixelText, ambientBubbles, sparkle } from '../ui';

const SAND_TOP = 170; // y where the sand starts (water above, bar below)
const BAR_Y = 206;
const SURFACE_Y = 56; // floating toys ride the top of the water

interface Toy {
  id: string;
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  cool: number; // magic chest: next time it may open
}

interface Critter {
  sp: Species;
  name: string;
  img: Phaser.GameObjects.Image;
  tx: number;
  ty: number;
  speed: number;
  base: number;
  phase: number;
  eating: boolean;
  pause: number; // being petted: hold still until this time (ms)
  petAt: number;
  emoteAt: number;
  playUntil: number; // heading for the ball until this time (ms)
  hitAt: number; // last time it bumped the ball
  hat?: Phaser.GameObjects.Image; // outfit
  outfitId?: string;
}

export class TankScene extends Phaser.Scene {
  private critters: Critter[] = [];
  private toys: Toy[] = [];
  private flakes: Phaser.GameObjects.Image[] = [];
  private labelTimer?: Phaser.Time.TimerEvent;
  private label?: Phaser.GameObjects.Container;
  private dragMoved = false;
  private dragObj: Phaser.GameObjects.Image | null = null;
  private dragDX = 0;
  private dragDY = 0;
  private screens = 1;
  private worldW = W;
  private dots: Phaser.GameObjects.Image[] = [];
  private arrows: { l: Phaser.GameObjects.Image; r: Phaser.GameObjects.Image } | null = null;
  private demo?: Phaser.Tweens.Tween;
  private pan: { x: number; sx: number; moved: boolean } | null = null;
  private touch: { c: Critter; lx: number; ly: number; dist: number } | null = null;
  private lastCheer = 0;
  private feedBtn?: Phaser.GameObjects.Container;

  constructor() {
    super('Tank');
  }

  create(data?: { arrive?: boolean }): void {
    this.critters = [];
    this.toys = [];
    this.flakes = [];
    fadeIn(this);

    // the tank grows a screen at a time; swipe to look around
    this.screens = tankScreens(state.fish.length + state.decor.length);
    this.worldW = W * this.screens;
    this.dots = [];
    this.pan = null;
    this.demo = undefined;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, 240);
    cam.scrollX = 0;
    // a fresh purchase asks us to open on the screen where it landed
    const focus = this.registry.get('focusPage') as number | undefined;
    if (focus !== undefined) {
      this.registry.remove('focusPage');
      cam.scrollX = Phaser.Math.Clamp(focus, 0, this.screens - 1) * W;
    }
    for (let i = 0; i < Math.ceil(this.worldW / TILE_W); i++) {
      // every other tile is mirrored so the hills and kelp join up without a seam
      this.add.image(160 + TILE_W * i, 120, 'bg_water').setFlipX(i % 2 === 1);
      this.add.image(160 + TILE_W * i, SAND_TOP + 22 - 4, 'bg_sand').setFlipX(i % 2 === 1).setDepth(5);
    }
    ambientBubbles(this, 1, this.worldW);

    // decorations (drag to rearrange)
    state.decor.forEach((_d, i) => this.spawnDecor(i));

    // creatures
    state.fish.forEach((f, i) => {
      const isNew = !!data?.arrive && i === state.fish.length - 1;
      this.spawnFish(f.id, f.name, isNew, f.outfit);
    });

    // HUD
    menuBar(this, () => goto(this, 'Tank'));
    this.goalChip();


    // page dots and edge arrows say the tank is wider than the screen
    this.arrows = null;
    if (this.screens > 1) {
      for (let i = 0; i < this.screens; i++) {
        this.dots.push(this.add.image(W / 2 + (i - (this.screens - 1) / 2) * 12, 24, 'pearl').setScale(0.8).setDepth(40).setScrollFactor(0));
      }
      const mk = (x: number, ang: number) => this.add.image(x, 100, 'arrow').setScale(2).setAngle(ang).setDepth(40).setScrollFactor(0);
      this.arrows = { l: mk(10, 90), r: mk(W - 10, -90) };
    }
    if (this.screens > state.tankSeen) {
      update((d) => void (d.tankSeen = this.screens));
      this.time.delayedCall(data?.arrive ? 3200 : 1000, () => this.announceGrowth());
    }

    // bottom bar + purple tank bezel with gold rivets
    const bar = this.add.graphics().setDepth(30).setScrollFactor(0);
    bar.fillStyle(0x2a1a3d, 1).fillRect(0, BAR_Y, W, 34);
    bar.fillStyle(0x6b4a99, 1).fillRect(0, BAR_Y, W, 3);
    bar.fillStyle(0x14243d, 1).fillRect(0, BAR_Y + 3, W, 1);
    const frame = this.add.graphics().setDepth(35).setScrollFactor(0);
    frame.fillStyle(0x3b2557, 1);
    frame.fillRect(0, 0, W, 3).fillRect(0, 0, 3, BAR_Y).fillRect(W - 3, 0, 3, BAR_Y);
    frame.fillStyle(0x6b4a99, 1).fillRect(0, 0, W, 1).fillRect(0, 0, 1, BAR_Y);
    frame.fillStyle(0xffd34d, 1);
    for (const [rx, ry] of [[1, 1], [W - 3, 1], [1, 100], [W - 3, 100], [1, BAR_Y - 4], [W - 3, BAR_Y - 4]] as const) frame.fillRect(rx, ry, 2, 2);
    // small icon tiles (dark blue, like the design), labelled underneath. Order: DIVE, BOOK, SHOP, FEED, PEARLS.
    const tile = { fill: 0x2b5aa0, hi: 0xffd34d, lo: 0x0b1730 };
    const gap = 48;
    const items: { word: string; tex: string; scale: number; act: () => void; pulse: boolean }[] = [
      { word: 'DIVE', tex: subKey(this), scale: 0.42, act: () => goto(this, 'Dive'), pulse: true },
      { word: 'BOOK', tex: 'ico_book', scale: 1.4, act: () => goto(this, 'Book'), pulse: false },
      { word: 'SHOP', tex: 'chest', scale: 0.7, act: () => goto(this, 'Shop'), pulse: false },
      { word: 'FEED', tex: 'ico_food', scale: 1.4, act: () => this.sprinkle(), pulse: false },
    ];
    // order: DIVE, BOOK, SHOP, FEED, then the pearl count (the group is centred as a whole)
    const x0 = W / 2 - 108;
    items.forEach((it, i) => {
      const x = x0 + i * gap;
      const btn = iconButton(this, x, 218, 38, 24, it.tex, it.act, { iconScale: it.scale, pulse: it.pulse, ...tile }).setDepth(40).setScrollFactor(0);
      if (it.word === 'FEED') this.feedBtn = btn;
      pixelText(this, it.word, x, 235, 1, 0xffffff).setDepth(40).setScrollFactor(0);
    });
    this.refreshFeedButton();
    const px = x0 + 3 * gap + 60;
    new PearlCounter(this, px, 218).container.setDepth(40).setScrollFactor(0);
    pixelText(this, 'PEARLS', px, 235, 1, 0xffffff).setDepth(40).setScrollFactor(0);

    // empty water: a tap feeds the fish, a swipe slides the tank
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      this.demo?.stop();
      this.demo = undefined;
      if (over.length === 0 && p.y > 28 && p.y < BAR_Y) this.pan = { x: p.x, sx: cam.scrollX, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const tch = this.touch;
      if (tch && p.isDown) {
        tch.dist += Math.hypot(p.x - tch.lx, p.y - tch.ly);
        tch.lx = p.x;
        tch.ly = p.y;
        const { img } = tch.c;
        const near = Phaser.Math.Distance.Between(p.worldX, p.worldY, img.x, img.y) < Math.max(34, img.displayWidth * 0.7);
        if (tch.dist > 16 && near) this.petCritter(tch.c);
        return;
      }
      const pan = this.pan;
      if (!pan || !p.isDown) return;
      const dx = p.x - pan.x;
      if (Math.abs(dx) > 6) pan.moved = true;
      if (pan.moved && this.screens > 1) cam.scrollX = Phaser.Math.Clamp(pan.sx - dx, 0, this.worldW - W);
    });
    const release = (p: Phaser.Input.Pointer): void => {
      const tch = this.touch;
      this.touch = null;
      if (tch) {
        if (tch.dist < 10) this.tapCritter(tch.c);
        return;
      }
      const pan = this.pan;
      this.pan = null;
      if (!pan) return;
      if (!pan.moved) {
        if (p.y < SAND_TOP - 6 && this.useFeed()) this.dropFood(p.worldX);
        return;
      }
      // settle on the nearest screen, leaning the way she swiped
      const dir = Math.sign(pan.sx - cam.scrollX);
      const page = Phaser.Math.Clamp(Math.round(cam.scrollX / W - dir * 0.35), 0, this.screens - 1);
      this.tweens.add({ targets: cam, scrollX: page * W, duration: 220, ease: 'Quad.out' });
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('drag', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      this.dragMoved = true;
      this.dragObj = obj;
      this.placeDragged(p);
    });
    this.input.on('dragend', (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      this.dragObj = null;
      if (this.dragMoved && this.screens > 1) {
        // settle on whichever screen the decoration was dropped in
        const page = Phaser.Math.Clamp(Math.floor(obj.x / W), 0, this.screens - 1);
        this.tweens.add({ targets: cam, scrollX: page * W, duration: 220, ease: 'Quad.out' });
      }
      const idx = obj.getData('decorIndex') as number;
      if (state.decor[idx]) {
        update((d) => {
          d.decor[idx].x = Math.round(obj.x / (W / TILE_W));
          d.decor[idx].y = Math.round(obj.y);
        });
      }
      if (!this.dragMoved) {
        const toy = this.toys.find((t) => t.img === obj);
        if (toy?.id === 'ball') {
          toy.vy = -150;
          toy.vx = (Math.random() - 0.5) * 120;
          audio.bump();
        } else audio.speak(String(obj.getData('decorName')));
      }
      else audio.tap();
    });
    this.input.on('dragstart', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      this.dragMoved = false;
      this.tweens.killTweensOf(cam);
      this.dragDX = p.x + cam.scrollX - obj.x;
      this.dragDY = p.y - obj.y;
    });
  }

  /** Keep a dragged decoration under the finger, in world space, so it can follow the camera. */
  private placeDragged(p: Phaser.Input.Pointer): void {
    const obj = this.dragObj;
    if (!obj) return;
    obj.x = Phaser.Math.Clamp(p.x + this.cameras.main.scrollX - this.dragDX, 14, this.worldW - 14);
    obj.y = obj.getData('surface') ? SURFACE_Y : Phaser.Math.Clamp(p.y - this.dragDY, SAND_TOP + 8, BAR_Y - 6);
    obj.setDepth(6 + obj.y / 100);
  }

  private spawnDecor(i: number): void {
    const d = state.decor[i];
    const def = decorById(d.id);
    const img = this.add.image(d.x * (W / TILE_W), def.surface ? SURFACE_Y : d.y, decorKey(this, def.id, def.tex)).setOrigin(0.5, 1).setScale(def.scale);
    img.setDepth(6 + img.y / 100);
    img.setData('decorIndex', i);
    img.setData('decorName', def.name);
    img.setData('surface', !!def.surface);
    img.setInteractive({ draggable: true, useHandCursor: true });
    if (def.id === 'seaweed' || def.id === 'kelp') {
      this.tweens.add({ targets: img, angle: { from: -3, to: 3 }, duration: 1800 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    if (def.cat !== 'toy') return;
    const toy: Toy = { id: def.id, img, vx: 0, vy: 0, cool: 0 };
    this.toys.push(toy);
    if (def.surface) {
      // the ducky and the boat bob on the surface and drift a little
      this.tweens.add({ targets: img, y: SURFACE_Y + 3, duration: 1100 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 1500 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    if (def.id === 'bubbler') {
      this.time.addEvent({
        delay: 380, loop: true,
        callback: () => {
          if (this.dragObj === img) return;
          const b = this.add.image(img.x + (Math.random() - 0.5) * 4, img.y - img.displayHeight + 6, 'mbub').setScale(0.5 + Math.random() * 0.7).setAlpha(0.8).setDepth(6);
          this.tweens.add({ targets: b, y: 30, x: b.x + (Math.random() - 0.5) * 24, alpha: 0.2, duration: 1800 + Math.random() * 900, onComplete: () => b.destroy() });
        },
      });
    }
  }

  private ball(): Phaser.GameObjects.Image | undefined {
    return this.toys.find((t) => t.id === 'ball')?.img;
  }

  /** Toys that do something: fish nudge the ball around, the magic chest opens when a fish swims by. */
  private updateToys(time: number, dt: number): void {
    for (const t of this.toys) {
      const { img } = t;
      if (t.id === 'ball' && this.dragObj !== img) {
        const floor = SAND_TOP + 20;
        for (const c of this.critters) {
          if (c.sp.swim === 'sand' || time - c.hitAt < 600) continue;
          const d = Phaser.Math.Distance.Between(img.x, img.y - 8, c.img.x, c.img.y);
          if (d < 20 + c.img.displayWidth * 0.45) {
            // a proper bump: the ball pops up and away from the fish, and spins
            c.hitAt = time;
            c.playUntil = 0;
            const dir = img.x === c.img.x ? (c.img.flipX ? -1 : 1) : Math.sign(img.x - c.img.x);
            t.vx = dir * (70 + Math.random() * 40);
            t.vy = -(90 + Math.random() * 40);
            audio.bump();
            burst(this, img.x, img.y - 8, 3);
            this.emote(c, 'emo_smile');
          }
        }
        t.vy += 70 * dt; // gravity pulls it down; fish bumps send it back up
        const drag = Math.pow(0.4, dt); // water slows it
        t.vx *= drag;
        t.vy *= Math.pow(0.55, dt);
        img.x = Phaser.Math.Clamp(img.x + t.vx * dt, 14, this.worldW - 14);
        img.y += t.vy * dt;
        if (img.y > floor) { img.y = floor; t.vy = -Math.abs(t.vy) * 0.55; if (Math.abs(t.vy) < 12) t.vy = 0; }
        if (img.y < 60) { img.y = 60; t.vy = Math.abs(t.vy) * 0.3; }
        if (img.x <= 14 || img.x >= this.worldW - 14) t.vx *= -0.6;
        img.setDepth(6 + img.y / 100);
        img.setAngle(img.angle + t.vx * dt * 2);
      }
      if (t.id === 'magicchest' && time > t.cool && this.dragObj !== img) {
        for (const c of this.critters) {
          if (Phaser.Math.Distance.Between(img.x, img.y - 12, c.img.x, c.img.y) < 54) {
            t.cool = time + 7000;
            img.setTexture('t_magicchest_open');
            audio.coin();
            sparkle(this, img.x, img.y - 26, 8);
            this.time.delayedCall(2000, () => img.setTexture('t_magicchest'));
            break;
          }
        }
      }
    }
  }

  private spawnFish(id: string, name: string, arriving: boolean, outfit?: string): void {
    const sp = speciesById(id);
    const onSand = sp.swim === 'sand';
    const base = fitScale(this, `fish_${sp.id}`, 56, 40, 1.7, 1);
    const x = arriving ? 30 + Math.random() * (W - 60) + this.cameras.main.scrollX : 30 + Math.random() * (this.worldW - 60);
    const y = onSand ? SAND_TOP + 15 : 50 + Math.random() * 100;
    const img = this.add.image(x, arriving ? -20 : y, `fish_${sp.id}`).setScale(base);
    img.setDepth(onSand ? 8 : 10);
    img.setInteractive({ useHandCursor: true });
    (img.input!.hitArea as Phaser.Geom.Rectangle).setTo(-6, -6, img.width + 12, img.height + 12);
    const c: Critter = {
      sp, name, img, tx: x, ty: y,
      speed: onSand ? 12 : sp.swim === 'float' ? 9 : (16 + Math.random() * 14) * sp.pace,
      base,
      phase: Math.random() * 6, eating: false, pause: 0, petAt: 0, emoteAt: 0, playUntil: 0, hitAt: 0,
    };
    const o = outfit ? outfitById(outfit) : undefined;
    if (o) {
      c.hat = this.add.image(x, y, o.tex).setDepth(img.depth + 0.1);
      c.outfitId = o.id;
    }
    this.critters.push(c);
    // a tap says the name; rubbing a fish with a finger pets it
    img.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.touch = { c, lx: p.x, ly: p.y, dist: 0 };
    });
    if (arriving) {
      this.tweens.add({ targets: img, y, duration: 900, ease: 'Bounce.out', onStart: () => audio.whoosh() });
      burst(this, x, 30, 9);
    }
  }

  /** A little bubble with a face or a heart floats up from the fish. */
  private emote(c: Critter, key: 'emo_heart' | 'emo_smile'): void {
    const now = this.time.now;
    if (now - c.emoteAt < 900) return;
    c.emoteAt = now;
    const b = this.add.image(c.img.x + (c.img.flipX ? 6 : -6), c.img.y - 16, key).setScale(0.3).setDepth(46);
    this.tweens.add({ targets: b, scale: 1.25, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: b, y: b.y - 26, x: b.x + (Math.random() - 0.5) * 10, duration: 1400, ease: 'Sine.out' });
    this.tweens.add({ targets: b, alpha: 0, delay: 900, duration: 500, onComplete: () => b.destroy() });
  }

  /** Rubbing a fish: it holds still, wiggles happily and sends up a heart. */
  private petCritter(c: Critter): void {
    const now = this.time.now;
    c.pause = now + 900;
    if (now - c.petAt < 1100) return;
    c.petAt = now;
    this.emote(c, 'emo_heart');
    audio.pop();
    burst(this, c.img.x, c.img.y - 4, 3);
    if (now - this.lastCheer > 5000) {
      this.lastCheer = now;
      audio.speak('Aww!');
    }
  }

  private goalObjs: Phaser.GameObjects.GameObject[] = [];

  /** "Saving for": the goal item, how many pearls she still needs, and a bar. Tap it to see more or stop saving. */
  private goalChip(): void {
    for (const o of this.goalObjs) o.destroy();
    this.goalObjs = [];
    const goal = goalInfo(state.goal, state);
    if (!goal) return;
    const have = Math.min(state.pearls, goal.price);
    const ready = state.pearls >= goal.price;
    const c = this.add.container(58, 38).setDepth(40).setScrollFactor(0);
    this.goalObjs.push(c);
    c.add(panel(this, 104, 26, ready ? 0x2b9a5a : 0x14507a, ready ? 0x5fd18d : 0x3a86b8, 0x0b3050));
    c.add(this.add.image(-40, 0, goal.tex).setScale(fitScale(this, goal.tex, 18, 18, 1.4, 0.3)));
    const bw = 66;
    c.add(this.add.rectangle(8, 6, bw, 6, 0x0b1730));
    if (have > 0) c.add(this.add.rectangle(8 - bw / 2 + (bw * have) / goal.price / 2, 6, (bw * have) / goal.price, 4, ready ? 0x7dffa0 : 0xffd34d));
    c.add(pixelText(this, ready ? 'GO SHOP!' : `NEED ${pearlsToGo(goal, state.pearls)} MORE`, 8, -5, 1, 0xffffff));
    c.setSize(104, 26).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      audio.tap();
      this.goalDetails(goal.name, goal.price, goal.tex);
    });
    if (ready) this.tweens.add({ targets: c, scale: 1.06, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Bigger view of the goal, with a way to stop saving for it. */
  private goalDetails(name: string, price: number, tex: string): void {
    const objs: Phaser.GameObjects.GameObject[] = [];
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      objs.push(o);
      return o;
    };
    const close = (): void => objs.forEach((o) => o.destroy());
    const need = Math.max(0, price - state.pearls);
    keep(this.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.92).setDepth(100).setScrollFactor(0)).setInteractive();
    keep(pixelText(this, `SAVING FOR ${name}`, W / 2, 28, name.length > 14 ? 1 : 2, 0xffffff)).setDepth(101).setScrollFactor(0);
    keep(this.add.image(W / 2, 84, tex).setScale(fitScale(this, tex, 70, 50, 3, 1.2)).setDepth(101).setScrollFactor(0));
    const n = Math.min(price, 20);
    const perRow = n <= 10 ? n : 10;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const pearl = keep(this.add.image(W / 2 + ((i % perRow) - (inRow - 1) / 2) * 16, 126 + row * 14, 'pearl').setScale(1.4).setDepth(101).setScrollFactor(0));
      if (i >= state.pearls) pearl.setTint(0x5b7fa8).setAlpha(0.5);
    }
    keep(pixelText(this, need > 0 ? `YOU NEED ${need} MORE` : 'YOU HAVE ENOUGH! GO SHOP!', W / 2, 172, 2, 0xffe14a)).setDepth(101).setScrollFactor(0);
    // picture buttons (no reading needed): green piggy = keep saving, orange piggy with a red X = stop
    const btn = (x: number, fill: number, hi: number, lo: number, stop: boolean, act: () => void): void => {
      const b = keep(this.add.container(x, 212).setDepth(105).setScrollFactor(0));
      b.add(panel(this, 64, 28, fill, hi, lo));
      b.add(this.add.image(0, 1, 'ico_piggy').setScale(stop ? 1 : 1.2));
      if (stop) b.add(pixelText(this, 'X', 16, -6, 2, 0xff4d4d));
      b.setSize(74, 38).setInteractive({ useHandCursor: true });
      b.on('pointerup', () => {
        audio.tap();
        act();
      });
    };
    btn(W / 2 - 50, 0x2b9a5a, 0x5fd18d, 0x186a3a, false, close);
    btn(W / 2 + 50, 0xb5532a, 0xe88a5a, 0x7a3418, true, () => {
      update((d) => void (d.goal = ''));
      close();
      this.goalChip();
      audio.speak(`OK, you are not saving for the ${name}.`);
    });
    audio.speak(need > 0 ? `You are saving for the ${name}. You need ${need} more pearls.` : `You have enough for the ${name}! Go to the shop!`);
  }

  /** Feeding is limited: returns false (and says so) once the fish are full, until the next dive. */
  private useFeed(): boolean {
    if (state.feedsLeft <= 0) {
      this.fishFull();
      return false;
    }
    update((d) => void d.feedsLeft--);
    this.refreshFeedButton();
    return true;
  }

  private refreshFeedButton(): void {
    this.feedBtn?.setAlpha(state.feedsLeft > 0 ? 1 : 0.45);
  }

  private fishFull(): void {
    audio.wrong();
    if (this.feedBtn) this.tweens.add({ targets: this.feedBtn, x: this.feedBtn.x + 3, duration: 50, yoyo: true, repeat: 3 });
    if (this.time.now - this.lastCheer < 2500) return;
    this.lastCheer = this.time.now;
    audio.speak("I'm full! Let's go diving!");
    const banner = pixelText(this, "I'M FULL! LET'S DIVE!", W / 2, 44, 2, 0xffe14a).setDepth(60).setScrollFactor(0);
    this.tweens.add({ targets: banner, alpha: 0, delay: 1800, duration: 500, onComplete: () => banner.destroy() });
  }

  /** The food jar: sprinkle flakes across whatever part of the tank is on screen. */
  private sprinkle(): void {
    if (!this.useFeed()) return;
    const x0 = this.cameras.main.scrollX;
    for (const f of [0.22, 0.5, 0.78]) this.dropFood(x0 + W * f);
    if (this.time.now - this.lastCheer > 5000) {
      this.lastCheer = this.time.now;
      audio.speak('Dinner time!');
    }
  }

  private tapCritter(c: Critter): void {
    audio.speak(`${c.name} the ${c.sp.name}. ${c.sp.letter}!`);
    this.label?.destroy();
    this.labelTimer?.remove();
    const g = pixelText(this, c.sp.letter, c.img.x, c.img.y - 26, 4, 0xffe14a);
    g.setDepth(45);
    this.label = g;
    this.tweens.add({ targets: g, y: g.y - 8, duration: 300, ease: 'Back.out' });
    this.tweens.add({ targets: c.img, angle: { from: -12, to: 12 }, duration: 120, yoyo: true, repeat: 2, onComplete: () => c.img.setAngle(0) });
    this.labelTimer = this.time.delayedCall(1700, () => {
      g.destroy();
      if (this.label === g) this.label = undefined;
    });
  }

  private dropFood(x: number): void {
    audio.tap();
    for (let i = 0; i < 3; i++) {
      const f = this.add.image(x + (i - 1) * 7, 34 + i * 3, 'flake').setScale(2).setDepth(20);
      this.flakes.push(f);
      this.tweens.add({
        targets: f,
        y: SAND_TOP + 4,
        duration: 5200 + i * 300,
        ease: 'Sine.in',
        onUpdate: () => (f.x += Math.sin((this.time.now + i * 400) / 300) * 0.12),
        onComplete: () => {
          this.tweens.add({ targets: f, alpha: 0, duration: 800, onComplete: () => this.removeFlake(f) });
        },
      });
    }
  }

  private removeFlake(f: Phaser.GameObjects.Image): void {
    this.flakes = this.flakes.filter((q) => q !== f);
    this.tweens.killTweensOf(f);
    f.destroy();
  }

  /** "Your tank grew!": say so, then slide over to the new part and back as a hint. */
  private announceGrowth(): void {
    if (this.pan) return;
    audio.speak('Your tank got bigger! Swipe to see more!');
    const banner = pixelText(this, 'BIGGER TANK!', W / 2, 44, 3, 0xffe14a).setDepth(60).setScrollFactor(0);
    this.tweens.add({ targets: banner, alpha: 0, delay: 2600, duration: 500, onComplete: () => banner.destroy() });
    this.demo = this.tweens.add({
      targets: this.cameras.main, scrollX: this.worldW - W, duration: 1500, yoyo: true, hold: 700, ease: 'Sine.inOut',
    });
  }

  // eslint-disable-next-line complexity -- TODO: known debt, refactor
  update(time: number, delta: number): void {
    const dt = delta / 1000;
    // dragging a decoration to the edge of the screen carries the tank along with it
    if (this.dragObj && this.screens > 1) {
      const p = this.input.activePointer;
      const cam = this.cameras.main;
      const edge = 36;
      const v = p.x < edge ? -(edge - p.x) : p.x > W - edge ? p.x - (W - edge) : 0;
      if (v !== 0) {
        cam.scrollX = Phaser.Math.Clamp(cam.scrollX + v * 6 * dt, 0, this.worldW - W);
        this.placeDragged(p);
      }
    }
    if (this.arrows) {
      const sx = this.cameras.main.scrollX;
      const pulse = 0.65 + Math.sin(time / 250) * 0.3;
      this.arrows.l.setAlpha(sx > 8 ? pulse : 0);
      this.arrows.r.setAlpha(sx < this.worldW - W - 8 ? pulse : 0);
      const page = Math.round(sx / W);
      this.dots.forEach((d, i) => d.setAlpha(i === page ? 1 : 0.35).setScale(i === page ? 0.95 : 0.7));
    }
    for (const c of this.critters) {
      const { sp, img } = c;
      const onSand = sp.swim === 'sand';
      // chase the nearest flake (fish only)
      if (!onSand && this.flakes.length) {
        let best: Phaser.GameObjects.Image | null = null;
        let bd = 170;
        for (const f of this.flakes) {
          const d = Phaser.Math.Distance.Between(img.x, img.y, f.x, f.y);
          if (d < bd) { bd = d; best = f; }
        }
        if (best) {
          c.tx = best.x;
          c.ty = best.y;
          if (bd < 9) {
            this.removeFlake(best);
            audio.eat();
            burst(this, img.x, img.y, 3);
            this.emote(c, 'emo_smile');
            this.tweens.add({ targets: img, scaleX: c.base * 1.15, scaleY: c.base * 1.15, duration: 90, yoyo: true, onComplete: () => img.setScale(c.base) });
          }
        }
      }
      if (time < c.pause) {
        img.setAngle(Math.sin(time / 70) * 5);
        continue;
      }
      if (c.pause > 0) {
        img.setAngle(0);
        c.pause = 0;
      }
      const dx = c.tx - img.x;
      const dy = c.ty - img.y;
      const dist = Math.hypot(dx, dy);
      const chasing = this.flakes.length > 0 && !onSand;
      const sp_ = c.speed * (chasing ? 2.6 : 1);
      if (dist > 3) {
        img.x += (dx / dist) * sp_ * dt;
        if (!onSand) img.y += (dy / dist) * sp_ * dt;
        if (Math.abs(dx) > 1) img.setFlipX(dx > 0);
      } else if (!chasing) {
        c.tx = 24 + Math.random() * (this.worldW - 48);
        c.ty = onSand ? SAND_TOP + 15 : 40 + Math.random() * 120;
        // sometimes go and bat the ball about
        if (!onSand && this.ball() && Math.random() < 0.5) c.playUntil = time + 4000 + Math.random() * 3000;
      }
      if (!onSand && !chasing && time < c.playUntil) {
        const ball = this.ball();
        if (ball) {
          c.tx = ball.x;
          c.ty = ball.y - 8;
        }
      }
      if (sp.swim === 'float') {
        const s = c.base + Math.sin(time / 380 + c.phase) * 0.12;
        img.setScale(c.base - (s - c.base) * 0.6, s);
      } else if (!onSand) {
        img.y += Math.sin(time / 320 + c.phase) * 0.12;
      }
      // hard size limit: a fish never grows past a gulp-bump above its normal size
      const lim = c.base * 1.2;
      if (img.scaleX > lim || img.scaleY > lim) img.setScale(c.base);
    }
    this.updateToys(time, dt);
    for (const c of this.critters) {
      if (!c.hat) continue;
      const pose = outfitPose(c.outfitId ?? 'partyhat', c.img.displayWidth, c.img.displayHeight, c.img.flipX);
      c.hat.setOrigin(0.5, pose.originY).setScale(pose.s).setPosition(c.img.x + pose.x, c.img.y + pose.y).setAngle(c.img.angle).setDepth(c.img.depth + 0.1);
    }
  }

}

