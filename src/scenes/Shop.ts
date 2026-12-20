import Phaser from 'phaser';
import { DECOR, OUTFITS, PAINTS, W, numWord, decorById, speciesById, type DecorDef } from '../data';
import { audio } from '../audio';
import { sellValue, tankScreens } from '../collection';
import { goalInfo, goalKey, shouldNudge, type GoalKind } from '../goal';
import { state, update, type SaveData } from '../save';
import { menuBar } from '../menubar';
import { decorKey, outfitPose, paintedKey, subKey } from '../shopart';
import { NAVY, PearlCounter, burst, fadeIn, fitScale, goto, homeButton, panel, pixelText, sparkle, tileBg } from '../ui';

type Tab = 'decor' | 'toys' | 'paint' | 'outfits' | 'sell';

/** Anything the shop can sell: shown on the pay screen and handed to onBought once paid for. */
interface Sale {
  key: string; // goalKey(...) of what is being bought
  name: string;
  price: number;
  tex: string;
  speech: string; // what the crab says when it is bought
  onBought: (draft: SaveData) => void; // runs inside the same save as the payment
}

const SLOT_Y = [103, 173];

export class ShopScene extends Phaser.Scene {
  private counter!: PearlCounter;
  private crab!: Phaser.GameObjects.Image;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private stage: Phaser.GameObjects.GameObject[] = [];
  private tabBtns: Phaser.GameObjects.Container[] = [];
  private busy = false;
  /** Bumped whenever a purchase screen opens or closes, so late callbacks from an old one are ignored. */
  private buyId = 0;
  private completing = false;
  private tab: Tab = 'decor';
  private page = 0;
  private paintTarget = 'sub'; // 'sub' or a decoration id
  private fishSel = 0;
  private fishOff = 0;
  private items: { def: DecorDef; img: Phaser.GameObjects.Image }[] = [];

  constructor() {
    super('Shop');
  }

  create(): void {
    fadeIn(this);
    this.busy = false;
    this.completing = false;
    this.overlay = [];
    this.stage = [];
    this.items = [];
    this.tabBtns = [];
    this.page = 0;
    this.fishSel = 0;
    this.fishOff = 0;
    this.paintTarget = 'sub';
    tileBg(this, 'bg_shop', 120);

    this.counter = new PearlCounter(this, 36, 26);
    this.counter.container.setDepth(40);
    homeButton(this, () => goto(this, 'Tank')).setDepth(40);
    menuBar(this, () => goto(this, 'Shop'));

    this.crab = this.add.image(40, 233, 'fish_crab').setOrigin(0.5, 1).setScale(1.7).setFlipX(true).setDepth(20);
    this.tweens.add({ targets: this.crab, y: 230, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // tabs: DECOR / TOYS / PAINT / OUTFITS
    const defs: { tab: Tab; icon: string; label: string; max: number }[] = [
      { tab: 'decor', icon: 'castle', label: 'DECOR', max: 20 },
      { tab: 'toys', icon: 't_ball', label: 'TOYS', max: 16 },
      { tab: 'paint', icon: 'ico_paint', label: 'PAINT', max: 20 },
      { tab: 'outfits', icon: 'o_partyhat', label: 'OUTFITS', max: 18 },
      { tab: 'sell', icon: 'pearl', label: 'SELL', max: 14 },
    ];
    const x0 = Math.max(86, W / 2 - 74);
    defs.forEach((d, i) => {
      const c = this.add.container(x0 + i * 46, 29).setDepth(30);
      c.add(panel(this, 44, 26, 0x4a3070, 0x6b4a99, 0x2b1a47));
      c.add(this.add.image(0, -3, d.icon).setScale(fitScale(this, d.icon, d.max, 14, 1.6, 0.3)));
      c.add(pixelText(this, d.label, 0, 8, 1, 0xffffff));
      c.setSize(44, 26).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => {
        if (this.busy || this.tab === d.tab) return;
        audio.tap();
        this.tab = d.tab;
        this.page = 0;
        this.build();
        this.crabSays(d.tab === 'sell' ? 'Sell back things you do not want. You get half the pearls back.' : d.tab === 'toys' ? 'Toys!' : d.tab === 'paint' ? 'Pick a paint color!' : d.tab === 'outfits' ? 'Outfits for your fish!' : 'Decorations!');
      });
      this.tabBtns.push(c);
    });
    this.build();
    this.time.delayedCall(400, () => audio.speak('Welcome to the shop!'));
  }

  // ----------------------------------------------------------------- layout

  private clearStage(): void {
    for (const o of this.stage) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.stage = [];
    this.items = [];
  }
  private add2<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.stage.push(o);
    return o;
  }

  private build(): void {
    this.clearStage();
    this.crab.setDepth(this.tab === 'decor' || this.tab === 'toys' || this.tab === 'sell' ? 20 : 5); // the paint and outfit panels sit in front of the crab
    this.tabBtns.forEach((c, i) => c.setAlpha(['decor', 'toys', 'paint', 'outfits', 'sell'][i] === this.tab ? 1 : 0.6));
    if (this.tab === 'sell') this.buildSell();
    else if (this.tab === 'decor' || this.tab === 'toys') this.buildShelves();
    else if (this.tab === 'paint') this.buildPaint();
    else this.buildOutfits();
  }

  private buildShelves(): void {
    const all = DECOR.filter((d) => (this.tab === 'toys' ? d.cat === 'toy' : d.cat === 'decor'));
    const pages = Math.max(...all.map((d) => d.page ?? 0)) + 1;
    const list = all.filter((d) => (d.page ?? 0) === this.page);
    const pitch = (W - 68) / 4;
    list.forEach((def, si) => {
      const x = 34 + (si % 5) * pitch;
      const y = SLOT_Y[Math.floor(si / 5)];
      const img = this.add2(this.add.image(x, y, def.tex).setOrigin(0.5, 1).setScale(fitScale(this, def.tex, 54, 46, 1.7, 0.8)).setDepth(10));
      this.items.push({ def, img });
      img.setInteractive({ useHandCursor: true });
      (img.input!.hitArea as Phaser.Geom.Rectangle).setTo(-10, -10, img.width + 20, img.height + 24);
      img.on('pointerdown', () => this.tapItem(def, img));
      this.pearlsFor(x, y + 9, def.price, 0.85);
    });
    if (pages > 1) {
      const more = this.add2(this.add.container(W - 70, 222).setDepth(40));
      more.add(panel(this, 56, 22, 0x6a3fb0, 0xa57be8, 0x44287a));
      more.add(pixelText(this, this.page === 0 ? 'MORE' : 'BACK', 0, 0, 2, 0xffffff));
      more.setSize(56, 22).setInteractive({ useHandCursor: true });
      more.on('pointerup', () => {
        if (this.busy) return;
        audio.tap();
        this.page = (this.page + 1) % pages;
        this.build();
      });
    }
    this.refreshItems();
  }

  /** Price shown as pearls in rows of five (count them!). */
  private pearlsFor(cx: number, y: number, price: number, scale: number, depth = 11): void {
    for (let i = 0; i < price; i++) {
      const row = Math.floor(i / 5);
      const inRow = Math.min(5, price - row * 5);
      const col = i % 5;
      this.add2(this.add.image(cx + (col - (inRow - 1) / 2) * 9 * scale, y + row * 7 * scale, 'pearl').setScale(scale).setDepth(depth));
    }
  }

  private refreshItems(): void {
    for (const { def, img } of this.items) img.setAlpha(state.pearls < def.price ? 0.75 : 1);
  }

  private crabSays(text: string): void {
    audio.speak(text);
    this.tweens.add({ targets: this.crab, angle: { from: -6, to: 6 }, duration: 110, yoyo: true, repeat: 3, onComplete: () => this.crab.setAngle(0) });
  }

  // ------------------------------------------------------------------ paint

  private buildPaint(): void {
    const decorTypes = [...new Set(state.decor.map((d) => d.id))].map((id) => decorById(id)).filter((d) => d.cat === 'decor').slice(0, 7);
    if (!decorTypes.some((d) => d.id === this.paintTarget)) this.paintTarget = 'sub';
    // preview
    const pv = this.add2(this.add.container(78, 100).setDepth(10));
    pv.add(panel(this, 132, 100, 0x2a8fb5, 0x4fb2cb, 0x1a6a8a));
    const target = this.paintTarget;
    const key = target === 'sub' ? subKey(this) : decorKey(this, target, decorById(target).tex);
    const img = this.add.image(0, 2, key);
    img.setScale(fitScale(this, key, 100, 70, target === 'sub' ? 1.8 : 3, 0.8));
    pv.add(img);
    this.add2(pixelText(this, target === 'sub' ? 'MY SUB' : decorById(target).name, 78, 158, 1, 0xffd34d)).setDepth(10);
    // swatches
    PAINTS.forEach((p, i) => {
      const x = 176 + (i % 4) * 38;
      const y = 74 + Math.floor(i / 4) * 52;
      const owned = state.paints.includes(p.id);
      const current = (target === 'sub' ? state.subColor || 'yellow' : state.decorPaint[target]) === p.id;
      const c = this.add2(this.add.container(x, y).setDepth(10));
      c.add(panel(this, 34, 46, current ? 0x2b9a5a : 0x4a3070, current ? 0x5fd18d : 0x6b4a99, 0x2b1a47));
      c.add(this.add.rectangle(0, -9, 22, 18, 0x14243d));
      c.add(this.add.rectangle(0, -9, 20, 16, Phaser.Display.Color.HexStringToColor(p.hex).color));
      if (owned) c.add(pixelText(this, current ? 'ON' : 'OK', 0, 14, 1, 0xffffff));
      else for (let k = 0; k < p.price; k++) c.add(this.add.image((k - (p.price - 1) / 2) * 9, 14, 'pearl').setScale(0.8));
      c.setSize(34, 46).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.tapPaint(p.id));
    });
    // what to paint: the sub, or any kind of decoration she owns
    const targets = [{ id: 'sub', tex: subKey(this) }, ...decorTypes.map((d) => ({ id: d.id, tex: decorKey(this, d.id, d.tex) }))];
    targets.forEach((t, i) => {
      const c = this.add2(this.add.container(92 + i * 29, 190).setDepth(10));
      c.add(panel(this, 27, 30, t.id === target ? 0xb08a1a : 0x3b2557, t.id === target ? 0xffd34d : 0x6b4a99, 0x2b1a47));
      c.add(this.add.image(0, 0, t.tex).setScale(fitScale(this, t.tex, 20, 20, 1.2, 0.3)));
      c.setSize(27, 30).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => {
        audio.tap();
        this.paintTarget = t.id;
        this.build();
      });
    });
    if (decorTypes.length === 0) this.add2(pixelText(this, 'BUY DECOR TO PAINT IT TOO', 190, 224, 1, 0x8fb4ff)).setDepth(10);
  }

  private tapPaint(id: string): void {
    if (this.busy) return;
    const p = PAINTS.find((x) => x.id === id)!;
    const target = this.paintTarget;
    const apply = (d: SaveData): void => {
      if (target === 'sub') d.subColor = id === 'yellow' ? '' : id;
      else d.decorPaint[target] = id;
    };
    if (state.paints.includes(id)) {
      update(apply);
      audio.good();
      this.build();
      this.crabSays(`${p.name}!`);
      return;
    }
    if (state.pearls < p.price) {
      audio.wrong();
      this.openWish('paint', id, `${p.name} paint`, p.price, 'ico_paint');
      return;
    }
    const tex = this.paintTarget === 'sub' ? paintedKey(this, 'sub', id, 'sub') : paintedKey(this, decorById(this.paintTarget).tex, id, 'decor');
    this.offer({
      key: goalKey('paint', id), name: `${p.name} paint`, price: p.price, tex,
      speech: `Now you have ${p.name} paint!`,
      onBought: (d) => {
        d.paints.push(id);
        apply(d);
      },
    });
  }

  // ---------------------------------------------------------------- outfits

  private buildOutfits(): void {
    const n = state.fish.length;
    this.fishSel = Math.min(this.fishSel, n - 1);
    // fish picker (scrolls when she has more than six)
    const shown = 6;
    for (let i = 0; i < Math.min(shown, n - this.fishOff); i++) {
      const fi = this.fishOff + i;
      const f = state.fish[fi];
      const key = `fish_${speciesById(f.id).id}`;
      const c = this.add2(this.add.container(70 + i * 32, 62).setDepth(10));
      c.add(panel(this, 28, 24, fi === this.fishSel ? 0xb08a1a : 0x3b2557, fi === this.fishSel ? 0xffd34d : 0x6b4a99, 0x2b1a47));
      c.add(this.add.image(0, 0, key).setScale(fitScale(this, key, 22, 16, 1, 0.2)));
      c.setSize(28, 24).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => {
        audio.tap();
        this.fishSel = fi;
        this.build();
      });
    }
    if (n > shown) {
      const mk = (x: number, ang: number, d: number): void => {
        const a = this.add2(this.add.image(x, 62, 'arrow').setScale(2).setAngle(ang).setDepth(10));
        a.setInteractive({ useHandCursor: true });
        a.on('pointerup', () => {
          this.fishOff = Phaser.Math.Clamp(this.fishOff + d, 0, n - shown);
          audio.tap();
          this.build();
        });
      };
      mk(46, 90, -1);
      mk(70 + shown * 32 - 8, -90, 1);
    }
    // big preview
    const f = state.fish[this.fishSel];
    const key = `fish_${speciesById(f.id).id}`;
    const pv = this.add2(this.add.container(W / 2, 112).setDepth(10));
    pv.add(panel(this, 150, 70, 0x2a8fb5, 0x4fb2cb, 0x1a6a8a));
    const sc = fitScale(this, key, 90, 46, 3.2, 0.8);
    const img = this.add.image(0, 6, key).setScale(sc);
    pv.add(img);
    if (f.outfit) {
      const o = OUTFITS.find((x) => x.id === f.outfit);
      if (o) {
        const pose = outfitPose(o.id, img.displayWidth, img.displayHeight, false);
        pv.add(this.add.image(pose.x, 6 + pose.y, o.tex).setOrigin(0.5, pose.originY).setScale(pose.s * 1.1));
      }
    }
    this.add2(pixelText(this, f.name, W / 2, 154, 1, 0xffd34d)).setDepth(10);
    // outfit shelf
    OUTFITS.forEach((o, i) => {
      const owned = state.outfits.includes(o.id);
      const worn = f.outfit === o.id;
      const x = W / 2 + (i - 2) * 62;
      const c = this.add2(this.add.container(x, 192).setDepth(10));
      c.add(panel(this, 58, 50, worn ? 0x2b9a5a : 0x4a3070, worn ? 0x5fd18d : 0x6b4a99, 0x2b1a47));
      c.add(this.add.image(0, -10, o.tex).setScale(fitScale(this, o.tex, 30, 18, 3, 1)));
      c.add(pixelText(this, o.name, 0, 4, 1, 0xffffff));
      if (owned) c.add(pixelText(this, worn ? 'ON' : 'OK', 0, 16, 1, 0xbfffd0));
      else for (let k = 0; k < Math.min(o.price, 8); k++) {
        const per = Math.min(o.price, 5);
        const row = Math.floor(k / 5);
        c.add(this.add.image(((k % 5) - (Math.min(per, o.price - row * 5) - 1) / 2) * 7, 14 + row * 6, 'pearl').setScale(0.65));
      }
      c.setSize(58, 50).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.tapOutfit(o.id));
    });
  }

  private tapOutfit(id: string): void {
    if (this.busy) return;
    const o = OUTFITS.find((x) => x.id === id)!;
    const f = state.fish[this.fishSel];
    if (state.outfits.includes(id)) {
      update((d) => {
        const fish = d.fish[this.fishSel];
        fish.outfit = fish.outfit === id ? undefined : id;
      });
      audio.good();
      this.build();
      this.crabSays(f.outfit ? `${f.name} looks great!` : `${f.name} took it off.`);
      return;
    }
    if (state.pearls < o.price) {
      audio.wrong();
      this.openWish('outfit', id, o.name, o.price, o.tex);
      return;
    }
    const fishIdx = this.fishSel;
    this.offer({
      key: goalKey('outfit', id), name: o.name, price: o.price, tex: o.tex,
      speech: `${state.fish[fishIdx].name} is wearing the ${o.name}!`,
      onBought: (d) => {
        d.outfits.push(id);
        d.fish[fishIdx].outfit = id;
      },
    });
  }

  // ------------------------------------------------------------------ decor

  private tapItem(def: DecorDef, item: Phaser.GameObjects.Image): void {
    if (this.busy) return;
    if (state.pearls < def.price) {
      this.tweens.add({ targets: item, x: item.x + 4, duration: 60, yoyo: true, repeat: 3 });
      audio.wrong();
      this.openWish('decor', def.id, def.name, def.price, def.tex);
      return;
    }
    this.offer({
      key: goalKey('decor', def.id), name: def.name, price: def.price, tex: def.tex,
      speech: `You got a ${def.name}! It is in your tank!`,
      onBought: (d) => this.placeDecor(def, d),
    });
  }

  private placeDecor(def: DecorDef, d: SaveData): void {
    // spread decorations over the whole tank: land in whichever screen has the fewest
    const screens = tankScreens(state.fish.length + state.decor.length + 1);
    const counts = Array.from({ length: screens }, (_v, s) => state.decor.filter((d) => Math.floor(d.x / 320) === s).length);
    const least = Math.min(...counts);
    const choices = counts.map((n, s) => (n === least ? s : -1)).filter((s) => s >= 0);
    const page = choices[Math.floor(Math.random() * choices.length)];
    const lo = 320 * page + 30;
    let x = lo + Math.round(Math.random() * 260);
    for (let tries = 0; tries < 40; tries++) {
      const cand = lo + Math.round(Math.random() * 260);
      if (state.decor.every((d) => Math.abs(d.x - cand) >= 38)) {
        x = cand;
        break;
      }
    }
    this.registry.set('focusPage', page); // the tank opens on it
    d.decor.push({ id: def.id, x, y: def.surface ? 56 : 186 + Math.round(Math.random() * 12) });
  }

  // ------------------------------------------------------------------- sell

  /** What she owns, on the shelves: tap one to sell it back for half its pearls. */
  private buildSell(): void {
    const owned = state.decor.map((d, index) => ({ index, def: decorById(d.id) }));
    if (owned.length === 0) {
      this.add2(pixelText(this, 'NOTHING TO SELL YET', W / 2, 120, 2, 0x8fb4ff)).setDepth(10);
      return;
    }
    const perPage = 10;
    const pages = Math.ceil(owned.length / perPage);
    this.page = Math.min(this.page, pages - 1);
    const pitch = (W - 68) / 4;
    owned.slice(this.page * perPage, (this.page + 1) * perPage).forEach(({ index, def }, si) => {
      const x = 34 + (si % 5) * pitch;
      const y = SLOT_Y[Math.floor(si / 5)];
      const tex = decorKey(this, def.id, def.tex);
      const img = this.add2(this.add.image(x, y, tex).setOrigin(0.5, 1).setScale(fitScale(this, tex, 54, 46, 1.7, 0.8)).setDepth(10));
      img.setInteractive({ useHandCursor: true });
      (img.input!.hitArea as Phaser.Geom.Rectangle).setTo(-10, -10, img.width + 20, img.height + 24);
      img.on('pointerdown', () => this.tapSell(index));
      this.pearlsFor(x, y + 9, sellValue(def.price), 0.85);
    });
    if (pages > 1) {
      const more = this.add2(this.add.container(W - 70, 222).setDepth(40));
      more.add(panel(this, 56, 22, 0x6a3fb0, 0xa57be8, 0x44287a));
      more.add(pixelText(this, this.page === pages - 1 ? 'BACK' : 'MORE', 0, 0, 2, 0xffffff));
      more.setSize(56, 22).setInteractive({ useHandCursor: true });
      more.on('pointerup', () => {
        if (this.busy) return;
        audio.tap();
        this.page = (this.page + 1) % pages;
        this.build();
      });
    }
  }

  private tapSell(index: number): void {
    if (this.busy || !state.decor[index]) return;
    this.openSell(index);
  }

  private openSell(index: number): void {
    this.busy = true;
    this.completing = false;
    const myId = ++this.buyId;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.overlay.push(o);
      return o;
    };
    const def = decorById(state.decor[index].id);
    const value = sellValue(def.price);
    const tex = decorKey(this, def.id, def.tex);
    keep(this.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.92).setDepth(100)).setInteractive();

    const back = keep(this.add.container(38, 218).setDepth(105));
    back.add(panel(this, 62, 22, 0x2b9a5a, 0x5fd18d, 0x186a3a));
    back.add(pixelText(this, 'BACK', 0, 0, 2, 0xffffff));
    back.setSize(62, 22).setInteractive({ useHandCursor: true });
    back.on('pointerup', () => {
      if (this.completing || myId !== this.buyId) return;
      audio.tap();
      this.closeBuy();
    });

    // the picture tells the story without reading: the thing, an arrow, then the pearls she gets
    const item = keep(this.add.image(W / 2, 62, tex).setScale(fitScale(this, tex, 90, 50, 3, 1.2)).setDepth(101));
    keep(pixelText(this, `SELL ${def.name}?`, W / 2, 20, 2, 0xffffff)).setDepth(101);
    keep(this.add.image(W / 2, 108, 'arrow').setScale(2).setDepth(101));
    const flying: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < value; i++) {
      const row = Math.floor(i / 5);
      const inRow = Math.min(5, value - row * 5);
      flying.push(keep(this.add.image(W / 2 + ((i % 5) - (inRow - 1) / 2) * 22, 140 + row * 20, 'pearl').setScale(1.9).setDepth(101)));
    }
    keep(pixelText(this, `YOU GET ${value}`, W / 2, 190, 2, 0xffe14a)).setDepth(101);

    // a big, clearly different button so it is never hit by accident
    const sell = keep(this.add.container(W - 56, 218).setDepth(105));
    sell.add(panel(this, 84, 26, 0xb5532a, 0xe88a5a, 0x7a3418));
    // button picture: this thing -> a pearl
    sell.add(this.add.image(-26, 0, tex).setScale(fitScale(this, tex, 22, 16, 1.5, 0.2)));
    sell.add(this.add.image(0, 0, 'arrow').setScale(1.3).setAngle(-90));
    sell.add(this.add.image(24, 0, 'pearl').setScale(1.5));
    sell.setSize(94, 36).setInteractive({ useHandCursor: true });
    sell.on('pointerup', () => {
      if (this.completing || myId !== this.buyId || !state.decor[index]) return;
      this.completing = true;
      update((d) => {
        d.decor.splice(index, 1);
        d.pearls += value;
      });
      this.counter.setValue(state.pearls);
      audio.coin();
      sparkle(this, W / 2, 88, 10);
      // the thing shrinks away and the pearls fly up into her pearl counter
      this.tweens.add({ targets: item, scale: 0, alpha: 0, duration: 400, ease: 'Back.in' });
      flying.forEach((p, i) =>
        this.tweens.add({ targets: p, x: this.counter.worldX, y: this.counter.worldY, scale: 0.9, duration: 650, delay: 200 + i * 60, ease: 'Quad.in', onComplete: () => { p.setVisible(false); this.counter.bump(); } }),
      );
      this.crabSays(`Sold! You got ${numWord(value)} ${value === 1 ? 'pearl' : 'pearls'}. Now you have ${numWord(state.pearls)}.`);
      this.time.delayedCall(1500, () => {
        if (myId === this.buyId) this.closeBuy();
      });
    });
    this.crabSays(`Sell the ${def.name}? You get ${numWord(value)} ${value === 1 ? 'pearl' : 'pearls'} back.`);
  }

  // -------------------------------------------------------------- saving goal

  /** Row of pearls for a price: the ones she has are bright, the ones she still needs are dim. */
  private pearlRow(keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T, y: number, price: number): void {
    const n = Math.min(price, 20);
    const perRow = n <= 10 ? n : 10;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const pearl = keep(this.add.image(W / 2 + ((i % perRow) - (inRow - 1) / 2) * 16, y + row * 14, 'pearl').setScale(1.4).setDepth(101));
      if (i >= state.pearls) pearl.setTint(0x25405f).setAlpha(0.6);
    }
  }

  /** She wants something she cannot afford yet: show how far away it is, and let her choose to save for it (or stop). */
  private openWish(kind: GoalKind, id: string, name: string, price: number, tex: string): void {
    this.busy = true;
    this.completing = false;
    const myId = ++this.buyId;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.overlay.push(o);
      return o;
    };
    const key = goalKey(kind, id);
    const need = price - state.pearls;
    keep(this.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.92).setDepth(100)).setInteractive();
    keep(pixelText(this, name, W / 2, 24, 2, 0xffffff)).setDepth(101);
    keep(this.add.image(W / 2, 80, tex).setScale(fitScale(this, tex, 70, 50, 3, 1.2)).setDepth(101));
    this.pearlRow(keep, 120, price);
    keep(pixelText(this, `IT COSTS ${price}. YOU HAVE ${state.pearls}.`, W / 2, 160, 1, 0xbfe3ff)).setDepth(101);
    keep(pixelText(this, `YOU NEED ${need} MORE`, W / 2, 178, 2, 0xffe14a)).setDepth(101);

    const back = keep(this.add.container(38, 218).setDepth(105));
    back.add(panel(this, 62, 22, 0x6b4a99, 0x8a68b8, 0x3b2557));
    back.add(pixelText(this, 'BACK', 0, 0, 2, 0xffffff));
    back.setSize(62, 22).setInteractive({ useHandCursor: true });
    back.on('pointerup', () => {
      if (myId !== this.buyId) return;
      audio.tap();
      this.closeBuy();
    });
    const saving = state.goal === key;
    const main = keep(this.add.container(W - 44, 218).setDepth(105));
    // a piggy bank says "save up" without any reading; while saving, a red X over it means "stop"
    main.add(panel(this, 56, 26, saving ? 0xb5532a : 0x2b9a5a, saving ? 0xe88a5a : 0x5fd18d, saving ? 0x7a3418 : 0x186a3a));
    main.add(this.add.image(0, 1, 'ico_piggy').setScale(saving ? 1 : 1.2));
    if (saving) main.add(pixelText(this, 'X', 14, -5, 2, 0xff4d4d));
    main.setSize(66, 36).setInteractive({ useHandCursor: true });
    main.on('pointerup', () => {
      if (myId !== this.buyId) return;
      audio.tap();
      update((d) => void (d.goal = saving ? '' : key));
      this.closeBuy();
      this.crabSays(saving ? `OK, you are not saving for the ${name}.` : `You are saving for the ${name}! You need ${numWord(need)} more. Let's go diving!`);
    });
    this.crabSays(`The ${name} costs ${numWord(price)}. You have ${numWord(state.pearls)}. You need ${numWord(need)} more.`);
  }

  /** Every purchase goes through here: if it would set back her goal, ask "still want it?" first. */
  private offer(sale: Sale): void {
    const goal = goalInfo(state.goal, state);
    if (goal && shouldNudge(goal, sale.key, sale.price, state.pearls)) this.openNudge(sale, goal.name, goal.price, goal.tex);
    else this.openBuy(sale);
  }

  private openNudge(sale: Sale, goalName: string, goalPrice: number, goalTex: string): void {
    this.busy = true;
    this.completing = false;
    const myId = ++this.buyId;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.overlay.push(o);
      return o;
    };
    keep(this.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.92).setDepth(100)).setInteractive();
    keep(pixelText(this, 'STILL WANT IT?', W / 2, 26, 3, 0xffffff)).setDepth(101);
    // the goal, and how many pearls she has toward it (filled) versus still needs (empty)
    keep(this.add.image(W / 2, 92, goalTex).setScale(fitScale(this, goalTex, 70, 50, 3, 1.2)).setDepth(101));
    keep(pixelText(this, `SAVING FOR ${goalName}`, W / 2, 110, 1, 0xffd34d)).setDepth(101);
    this.pearlRow(keep, 128, goalPrice);
    const left = state.pearls - sale.price;
    keep(pixelText(this, `IF YOU BUY ${sale.name} YOU WILL HAVE ${left}`, W / 2, 166, 1, 0xffb08a)).setDepth(101);

    const btn = (x: number, w: number, label: string, fill: number, hi: number, lo: number, act: () => void): void => {
      const b = keep(this.add.container(x, 206).setDepth(105));
      b.add(panel(this, w, 26, fill, hi, lo));
      b.add(pixelText(this, label, 0, 0, 2, 0xffffff));
      b.setSize(w, 26).setInteractive({ useHandCursor: true });
      b.on('pointerup', () => {
        if (myId !== this.buyId) return;
        audio.tap();
        act();
      });
    };
    // the big, easy button keeps saving; buying anyway is smaller and tucked in the corner
    btn(W / 2 - 44, 144, 'KEEP SAVING', 0x2b9a5a, 0x5fd18d, 0x186a3a, () => {
      this.closeBuy();
      this.crabSays('Good thinking! Keep saving!');
    });
    btn(W - 44, 72, 'BUY IT', 0x6b4a99, 0x8a68b8, 0x3b2557, () => {
      this.closeBuy();
      this.openBuy(sale);
    });
    this.crabSays(`You are saving for the ${goalName}. You have ${numWord(state.pearls)}. You need ${numWord(goalPrice)}. Do you still want the ${sale.name}?`);
  }

  // -------------------------------------------------------------- pay screen

  private openBuy(sale: Sale): void {
    this.busy = true;
    this.completing = false;
    const myId = ++this.buyId;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.overlay.push(o);
      return o;
    };
    const dim = keep(this.add.rectangle(W / 2, 120, W, 240, 0x07182c, 0.92).setDepth(100));
    dim.setInteractive(); // swallows taps so nothing behind the overlay can be hit; only BACK closes it

    // explicit BACK button, tucked in the corner away from the pearls so little fingers don't hit it by accident
    const back = keep(this.add.container(38, 218).setDepth(105));
    back.add(panel(this, 62, 22, 0x2b9a5a, 0x5fd18d, 0x186a3a));
    back.add(pixelText(this, 'BACK', 0, 0, 2, 0xffffff));
    back.setSize(62, 22).setInteractive({ useHandCursor: true });
    back.on('pointerup', () => {
      if (this.completing || myId !== this.buyId) return;
      audio.tap();
      this.closeBuy();
    });

    // the item and its price sit left of the receipt
    const ix = (W - 112) / 2;
    const item = keep(this.add.image(ix, 88, sale.tex).setScale(fitScale(this, sale.tex, 90, 64, 3.4, 1.4)).setDepth(101));
    this.tweens.add({ targets: item, y: 84, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    keep(pixelText(this, String(sale.price), ix, 36, 4, 0xffe14a)).setDepth(101);

    // RECEIPT: what she has, what this costs, what is left (subtraction, with real pearls)
    const have = state.pearls;
    const left = have - sale.price;
    const rw = 100;
    const rx = W - rw / 2 - 6; // panel centre
    keep(panel(this, rw, 114, 0x14507a, 0x3a86b8, 0x0b3050).setPosition(rx, 82).setDepth(101));
    const L = (text: string, x: number, y: number, scale: number, color: number, shadow: number | null = null): void => {
      const t = pixelText(this, text, 0, y, scale, color, shadow).setDepth(102);
      t.x = x + t.width / 2;
      keep(t);
    };
    const R = (text: string, x: number, y: number, scale: number, color: number): void => {
      const t = pixelText(this, text, 0, y, scale, color, NAVY).setDepth(102);
      t.x = x - t.width / 2;
      keep(t);
    };
    const lx = rx - rw / 2 + 8;
    const rr = rx + rw / 2 - 8;
    const row = (label: string, y: number, value: string, color: number): void => {
      L(label, lx, y - 6, 1, 0xbfe3ff);
      keep(this.add.image(lx + 5, y + 7, 'pearl').setScale(1.2).setDepth(102));
      R(value, rr, y + 7, 2, color);
    };
    row('YOU HAVE', 40, String(have), 0xffffff);
    row('THIS COSTS', 72, `-${sale.price}`, 0xffb08a);
    keep(this.add.rectangle(rx, 91, rw - 16, 1, 0x8fc4ee, 0.8).setDepth(102));
    row('YOU WILL HAVE', 109, String(left), 0x7dffa0);

    let paid = 0;
    let landed = 0;
    const n = sale.price;
    const perRow = n <= 7 ? n : 10;
    const rows = Math.ceil(n / perRow);
    const sp = n <= 7 ? 34 : 28;
    const ps = n <= 7 ? 2.8 : 2.1;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const x = W / 2 + ((i % perRow) - (inRow - 1) / 2) * sp;
      const y0 = 168 + (row - (rows - 1) / 2) * 30;
      const pearl = keep(this.add.image(x, y0, 'pearl').setScale(ps).setDepth(102));
      pearl.setInteractive(new Phaser.Geom.Circle(5.5, 5.5, 6), Phaser.Geom.Circle.Contains);
      this.tweens.add({ targets: pearl, y: y0 - 4, duration: 500, delay: i * 80, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      pearl.once('pointerdown', () => {
        paid++;
        audio.tick(paid - 1);
        audio.speak(numWord(paid));
        this.counter.setValue(state.pearls - paid);
        pearl.disableInteractive();
        this.tweens.killTweensOf(pearl);
        this.tweens.add({
          targets: pearl, x: ix, y: 96, scale: 1, alpha: 0.2, duration: 380, ease: 'Quad.inOut',
          onComplete: () => {
            if (myId !== this.buyId) return; // this purchase screen was already closed
            burst(this, ix, 90, 4);
            // count pearls that have actually arrived; charge exactly once, when the last one lands
            landed++;
            if (landed === n) this.complete(sale, myId);
          },
        });
      });
    }
    this.crabSays(`${sale.name}. That costs ${numWord(n)}. You have ${numWord(have)}. You will have ${numWord(left)} left. Tap each pearl to pay!`);
  }

  private complete(sale: Sale, myId: number): void {
    if (this.completing || myId !== this.buyId) return; // never charge or place twice
    if (state.pearls < sale.price) {
      this.closeBuy();
      return;
    }
    this.completing = true;
    update((d) => {
      d.pearls = Math.max(0, d.pearls - sale.price);
      sale.onBought(d);
      if (d.goal === sale.key) d.goal = ''; // she got what she was saving for
    });
    this.counter.setValue(state.pearls);
    audio.fanfare();
    sparkle(this, W / 2, 88, 14);
    this.crabSays(`${sale.speech} Now you have ${numWord(state.pearls)} ${state.pearls === 1 ? 'pearl' : 'pearls'}.`);
    this.time.delayedCall(1700, () => {
      if (myId === this.buyId) this.closeBuy();
    });
  }

  private closeBuy(): void {
    this.buyId++;
    this.completing = false;
    for (const o of this.overlay) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.overlay = [];
    this.counter.setValue(state.pearls);
    this.busy = false;
    this.build();
  }
}
