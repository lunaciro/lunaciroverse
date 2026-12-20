// Static game data: creatures, decorations, colors, phrases.

export interface Pal {
  b: string; // body
  l: string; // light
  d: string; // dark
  f: string; // fins
  s?: string; // stripe
}

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
/** swim: free swimmer, crawls on the sand, or floats and pulses */
export type Swim = 'swim' | 'sand' | 'float';

export interface Species {
  id: string;
  name: string; // spoken + shown name, e.g. "clownfish"
  letter: string;
  art: string; // key into FISH_ART, or a legacy 'round' / 'long' recipe drawn from `pal`
  rarity: Rarity;
  swim: Swim;
  pace: number; // swim speed multiplier
  pal?: Pal; // only for the legacy recipes
  legacy?: boolean; // kept so older saved tanks still load; never caught again
}

export const RARITY_WEIGHT: Record<Rarity, number> = {
  common: 10, uncommon: 5, rare: 2.5, epic: 1, legendary: 0.4,
};

const sp = (id: string, name: string, letter: string, rarity: Rarity, swim: Swim = 'swim', pace = 1): Species => ({
  id, name, letter, art: id, rarity, swim, pace,
});

export const SPECIES: Species[] = [
  sp('clownfish', 'clownfish', 'C', 'common'),
  sp('bluetang', 'blue tang', 'B', 'common'),
  sp('sunnytang', 'sunny tang', 'S', 'common'),
  sp('angelfish', 'angelfish', 'A', 'common', 'swim', 0.9),
  sp('crab', 'crab', 'C', 'common', 'sand'),
  sp('puffer', 'pufferfish', 'P', 'uncommon', 'swim', 0.8),
  sp('lionfish', 'lionfish', 'L', 'uncommon', 'swim', 0.8),
  sp('seahorse', 'seahorse', 'S', 'uncommon', 'swim', 0.7),
  sp('eel', 'moray eel', 'M', 'uncommon', 'swim', 0.9),
  sp('jelly', 'jellyfish', 'J', 'uncommon', 'float'),
  sp('turtle', 'sea turtle', 'T', 'rare', 'swim', 0.6),
  sp('octopus', 'octopus', 'O', 'rare', 'swim', 0.8),
  sp('stingray', 'stingray', 'S', 'rare', 'swim', 0.8),
  sp('swordfish', 'swordfish', 'S', 'rare', 'swim', 1.4),
  sp('dolphin', 'dolphin', 'D', 'rare', 'swim', 1.3),
  sp('reefshark', 'reef shark', 'R', 'epic', 'swim', 1.1),
  sp('hammerhead', 'hammerhead shark', 'H', 'epic', 'swim', 1.1),
  sp('manta', 'manta ray', 'M', 'epic', 'swim', 0.7),
  sp('whaleshark', 'whale shark', 'W', 'legendary', 'swim', 0.6),
  sp('angler', 'anglerfish', 'A', 'legendary', 'swim', 0.7),
  // round two
  sp('goldfish', 'goldfish', 'G', 'common'),
  sp('betta', 'betta fish', 'B', 'common', 'swim', 0.9),
  sp('zebrafish', 'zebrafish', 'Z', 'common', 'swim', 1.2),
  sp('tuna', 'tuna', 'T', 'common', 'swim', 1.3),
  sp('shrimp', 'shrimp', 'S', 'common', 'sand'),
  sp('koi', 'koi', 'K', 'uncommon', 'swim', 0.8),
  sp('piranha', 'piranha', 'P', 'uncommon', 'swim', 1.2),
  sp('urchin', 'sea urchin', 'U', 'uncommon', 'sand', 0.5),
  sp('lobster', 'lobster', 'L', 'uncommon', 'sand', 0.8),
  sp('flounder', 'flounder', 'F', 'uncommon', 'sand', 0.7),
  sp('barracuda', 'barracuda', 'B', 'uncommon', 'swim', 1.5),
  sp('penguin', 'penguin', 'P', 'rare', 'swim', 1.1),
  sp('otter', 'sea otter', 'O', 'rare', 'swim', 0.9),
  sp('nautilus', 'nautilus', 'N', 'rare', 'swim', 0.6),
  sp('nudibranch', 'sea slug', 'S', 'rare', 'sand', 0.5),
  sp('sunfish', 'sunfish', 'S', 'rare', 'swim', 0.6),
  sp('narwhal', 'narwhal', 'N', 'epic', 'swim', 0.9),
  sp('orca', 'orca', 'O', 'epic', 'swim', 1.2),
  sp('bluewhale', 'blue whale', 'B', 'legendary', 'swim', 0.5),
  sp('seadragon', 'sea dragon', 'S', 'legendary', 'swim', 0.6),
  // round three
  sp('parrotfish', 'parrotfish', 'P', 'common', 'swim', 1),
  sp('hermitcrab', 'hermit crab', 'H', 'common', 'sand', 0.7),
  sp('starfish', 'starfish', 'S', 'uncommon', 'sand', 0.5),
  sp('boxfish', 'boxfish', 'B', 'uncommon', 'swim', 0.8),
  sp('seal', 'seal', 'S', 'rare', 'swim', 1.1),
  sp('manatee', 'manatee', 'M', 'rare', 'swim', 0.5),
  sp('axolotl', 'axolotl', 'A', 'rare', 'sand', 0.6),
  sp('mantisshrimp', 'mantis shrimp', 'M', 'epic', 'sand', 0.9),
  sp('greatwhite', 'great white shark', 'G', 'epic', 'swim', 1.2),
  sp('humpback', 'humpback whale', 'H', 'legendary', 'swim', 0.5),
  // round four
  sp('neontetra', 'neon tetra', 'N', 'common', 'swim', 1.2),
  sp('seasnail', 'sea snail', 'S', 'common', 'sand', 0.5),
  sp('cuttlefish', 'cuttlefish', 'C', 'uncommon', 'swim', 0.8),
  sp('trumpetfish', 'trumpetfish', 'T', 'uncommon', 'swim', 0.9),
  sp('cowfish', 'cowfish', 'C', 'uncommon', 'swim', 0.8),
  sp('blobfish', 'blobfish', 'B', 'rare', 'swim', 0.5),
  sp('walrus', 'walrus', 'W', 'rare', 'swim', 0.7),
  sp('frogfish', 'frogfish', 'F', 'rare', 'sand', 0.5),
  sp('beluga', 'beluga whale', 'B', 'epic', 'swim', 0.8),
  sp('oarfish', 'oarfish', 'O', 'epic', 'swim', 0.7),
  // round five
  sp('guppy', 'guppy', 'G', 'common', 'swim', 1.2),
  sp('mudskipper', 'mudskipper', 'M', 'common', 'sand', 0.6),
  sp('salmon', 'salmon', 'S', 'common', 'swim', 1.2),
  sp('moonjelly', 'moon jelly', 'M', 'uncommon', 'float'),
  sp('flyingfish', 'flying fish', 'F', 'uncommon', 'swim', 1.4),
  sp('discus', 'discus fish', 'D', 'uncommon', 'swim', 0.8),
  sp('stonefish', 'stonefish', 'S', 'rare', 'sand', 0.5),
  sp('sawfish', 'sawfish', 'S', 'rare', 'swim', 0.9),
  sp('tigershark', 'tiger shark', 'T', 'epic', 'swim', 1.1),
  sp('giantsquid', 'giant squid', 'G', 'legendary', 'swim', 0.6),
];

/** The first eight fish. No longer caught, but still drawn if they are in a saved tank. */
const legacy = (id: string, name: string, letter: string, art: 'round' | 'long', pal: Pal): Species => ({
  id, name, letter, art, rarity: 'common', swim: 'swim', pace: 1, pal, legacy: true,
});
export const LEGACY_SPECIES: Species[] = [
  legacy('blue', 'blue fish', 'B', 'round', { b: '#3b82f6', l: '#7fb2ff', d: '#2250b8', f: '#ffd23f', s: '#bcdcff' }),
  legacy('red', 'red fish', 'R', 'round', { b: '#e8383d', l: '#ff7d7d', d: '#a3202c', f: '#ffb03f', s: '#ffd0c0' }),
  legacy('yellow', 'yellow fish', 'Y', 'round', { b: '#ffd23f', l: '#fff08a', d: '#d9971a', f: '#ff8f3a', s: '#ff8f3a' }),
  legacy('green', 'green fish', 'G', 'round', { b: '#3ccf6f', l: '#8cf0a8', d: '#1f9449', f: '#ffe14a', s: '#1f9449' }),
  legacy('orange', 'orange fish', 'O', 'long', { b: '#ff8f3a', l: '#ffbf7a', d: '#d4601a', f: '#ffffff', s: '#ffffff' }),
  legacy('pink', 'pink fish', 'P', 'long', { b: '#ff7eb6', l: '#ffb3d6', d: '#d44a86', f: '#ffe0f0', s: '#ffffff' }),
];

export const ALL_SPECIES: Species[] = [...SPECIES, ...LEGACY_SPECIES];

export const STARTER_FISH = ['clownfish', 'bluetang'];

export const speciesById = (id: string): Species =>
  ALL_SPECIES.find((s) => s.id === id) ?? SPECIES[0];

export const FISH_NAMES = [
  'Bubbles', 'Splash', 'Dot', 'Zig', 'Waffles', 'Pickle', 'Noodle', 'Muffin',
  'Pip', 'Coco', 'Sunny', 'Biscuit', 'Peanut', 'Gus', 'Mimi', 'Zuzu',
];

export interface DecorDef {
  id: string;
  name: string;
  price: number;
  tex: string;
  cat: 'decor' | 'toy';
  scale: number; // size in the tank: small things stay small, big things are taller than the fish
  surface?: boolean; // floats at the top of the tank
  page?: number; // which shelf page in the shop
}

const dd = (id: string, name: string, price: number, tex: string, scale: number, page = 0, cat: 'decor' | 'toy' = 'decor', surface = false): DecorDef =>
  ({ id, name, price, tex, scale, page, cat, surface });

export const DECOR: DecorDef[] = [
  dd('rock', 'smooth rock', 1, 'rock', 1),
  dd('seaweed', 'seaweed', 2, 'weed_0', 1),
  dd('starfish', 'starfish', 3, 'star', 1),
  dd('shell', 'spiral shell', 3, 'shell', 1),
  dd('coral', 'branch coral', 5, 'coral', 1),
  dd('anemone', 'anemone', 6, 'anemone', 1),
  dd('chest', 'treasure chest', 8, 'chest', 1),
  dd('arch', 'coral arch', 12, 'arch', 1.5),
  dd('ship', 'sunken ship', 15, 'ship', 1.5),
  dd('castle', 'stone castle', 20, 'castle', 1.5),
  dd('kelp', 'tall kelp', 4, 'd_kelp', 1.5, 1),
  dd('anchor', 'anchor', 7, 'd_anchor', 1.5, 1),
  dd('lamp', 'sea lamp', 9, 'd_lamp', 1.5, 1),
  dd('clam', 'giant clam', 10, 'd_clam', 1.5, 1),
  dd('lighthouse', 'lighthouse', 18, 'd_lighthouse', 1.5, 1),
  dd('ball', 'beach ball', 4, 't_ball', 1.2, 0, 'toy'),
  dd('duck', 'rubber ducky', 5, 't_duck', 1.4, 0, 'toy', true),
  dd('toyboat', 'toy boat', 6, 't_boat', 1.4, 0, 'toy', true),
  dd('bubbler', 'bubble machine', 10, 't_bubbler', 1.5, 0, 'toy'),
  dd('magicchest', 'magic chest', 12, 't_magicchest', 1.5, 0, 'toy'),
];

export interface PaintDef { id: string; name: string; hex: string; price: number }
export const PAINTS: PaintDef[] = [
  { id: 'yellow', name: 'yellow', hex: '#ffc534', price: 3 },
  { id: 'red', name: 'red', hex: '#e5484d', price: 3 },
  { id: 'orange', name: 'orange', hex: '#ff8f3a', price: 3 },
  { id: 'pink', name: 'pink', hex: '#ff7ab8', price: 3 },
  { id: 'purple', name: 'purple', hex: '#a57be8', price: 3 },
  { id: 'blue', name: 'blue', hex: '#3a7bd5', price: 3 },
  { id: 'teal', name: 'teal', hex: '#2fc4b8', price: 3 },
  { id: 'green', name: 'green', hex: '#4cc26a', price: 3 },
];
export const paintById = (id: string): PaintDef | undefined => PAINTS.find((p) => p.id === id);

export interface OutfitDef { id: string; name: string; price: number; tex: string }
export const OUTFITS: OutfitDef[] = [
  { id: 'flower', name: 'flower', price: 3, tex: 'o_flower' },
  { id: 'bow', name: 'bow', price: 4, tex: 'o_bow' },
  { id: 'partyhat', name: 'party hat', price: 5, tex: 'o_partyhat' },
  { id: 'shades', name: 'shades', price: 6, tex: 'o_shades' },
  { id: 'crown', name: 'crown', price: 8, tex: 'o_crown' },
];
export const outfitById = (id: string): OutfitDef | undefined => OUTFITS.find((o) => o.id === id);

export const decorById = (id: string): DecorDef =>
  DECOR.find((d) => d.id === id) ?? DECOR[0];

// Pattern colors (also used for color words)
export const COLORS = ['#e8383d', '#3b82f6', '#ffd23f', '#3ccf6f', '#a35de8', '#ff8f3a'];
export const COLOR_NAMES = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'];

export const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond'];

export const NUM_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A number as words, for the voice: "seven", "forty two", "one hundred". */
export const numWord = (n: number): string => {
  if (!Number.isInteger(n) || n < 0 || n > 999) return String(n);
  if (n < 20) return NUM_WORDS[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${NUM_WORDS[n % 10]}` : '');
  return `${NUM_WORDS[Math.floor(n / 100)]} hundred` + (n % 100 ? ` ${numWord(n % 100)}` : '');
};

export const PRAISE = ['Yes!', 'You did it!', 'Great job!', 'Hooray!', 'Wow!', 'Awesome!', 'Super!'];
export const OOPS = ['Oops, try again!', 'Not that one. Try again!', 'Almost! Try another!'];

/** Width of one background tile / the original 4:3 design width. */
export const TILE_W = 320;
export const H = 240;
export const MAX_W = 572;
/** Logical game width. Height is fixed; width follows the screen shape (never narrower than 4:3). */
export let W = 320;
export function setW(v: number): void {
  W = v;
}
export function widthForAspect(aspect: number): number {
  return Math.max(TILE_W, Math.min(MAX_W, Math.round((H * aspect) / 2) * 2));
}
