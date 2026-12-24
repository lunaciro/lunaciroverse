# Pearl Divers

A retro, 90s-style math / letters / patterns game for toddlers, inspired by the
feel of 1990s edutainment (dive, earn, decorate a fish tank). All art, sound and
characters are original and generated in code: **no image or audio assets**.

## Repo layout

This is a pnpm workspace. Pearl Divers lives in `apps/pearl-divers`; shared code will move into `packages/` only when a second game needs it. Paths such as `src/save.ts` in this README are relative to `apps/pearl-divers/`. Commands below run from the repo root.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # round-generation, skills and save unit tests
pnpm lint       # ESLint (also runs on staged files in the pre-commit hook, and in CI)
pnpm build      # production build -> apps/pearl-divers/dist/ (deploy to Vercel as a static site)
pnpm single     # one self-contained dist/index.html (easy to share/preview)
```

Add `?reset` to the URL to wipe the saved game.

**Prerequisite: Gitleaks.** Commits are scanned for secrets by a Husky pre-commit hook
(installed automatically by `pnpm install`) that needs the `gitleaks` binary on your
machine: `brew install gitleaks` (or grab a release from
https://github.com/gitleaks/gitleaks/releases). Without it the hook prints a warning and
skips the scan. CI scans every push too (`.github/workflows/gitleaks.yml`); allowlist
false positives in `.gitleaks.toml`.

**Voice:** prompts use the device's built-in speech. The game picks the most natural
English voice available (`src/voice.ts`). Parents can **hold the speaker button in
the tank for ~1 second** to cycle through the best available voices (the choice is
saved). Installing higher-quality voices in the OS (e.g. Premium/Enhanced voices on
iPad/Mac, Natural voices in Edge) makes the biggest difference.

## The loop

1. **Dive** – 5 short, different rounds in random order, always touching every
   skill family (numbers, letters, colors/shapes, logic). Round kinds:
   find the number · find the letter · pop N bubbles (counting) ·
   add with pictures (tap the fish to count them) · find the color · find the shape ·
   what comes next (color patterns *and* shape patterns) · which one is different?
   Wrong taps never cost anything; after two misses the right answer glows.
   Every round is read aloud (browser speech); the speaker button repeats it.
2. **Catch** – a cut scene where the sub vacuums up a fish. There are 70 species
   (clownfish to blue whale, rarer ones turn up less often). A species she has not
   found yet joins the tank with a name and a letter; a repeat pays pearls instead
   (3 for common up to 10 for legendary). The odds favor species still missing.
3. **Tank** – tap water to feed, tap a fish to hear its name, drag decorations.
   The tank starts one screen wide and grows a screen for every 8 fish and
   decorations (up to four); swipe sideways to look around (edge arrows and page
   dots show there is more). New decorations appear in the newest screen.
   The book button opens the **fish book** (found fish plus silhouettes of the rest).
   Holding the pearl counter for 2 seconds opens a **parent menu**: next voice, four
   **save slots** (tap a slot to switch, an empty one starts a new game, "save a
   copy" backs up the current game into a free slot) and a hold-to-erase "start
   over" that only erases the current slot (voice and sound are shared). The first six color
   fish from early versions still load but are not part of the book.
4. **Shop** – spend pearls by *counting pearls* into the price. The pay screen has a receipt (YOU HAVE / THIS COSTS / YOU WILL HAVE) so buying is a small subtraction, and the crab says the numbers out loud.

### Puzzle skills

Puzzles are grouped into **skills**, each with five levels (`src/skills.ts`, rounds in `src/rounds.ts`):

| Skill | Puzzles | Level 1 -> 5 |
| --- | --- | --- |
| Counting | find the number, count the bubbles, which has more, what comes next | count to 3 -> numbers to 99 and skip counting by 2, 5, 10 |
| Add | fish sums, then written sums | sums to 4 -> two-digit sums to 100 |
| Subtract | take away | within 4 -> within 100 |
| Multiply | times tables | x1 and x2 -> tables to 12 x 12 |
| Divide | sharing and fractions | halves of small numbers -> divide to 144, thirds to tenths |
| Patterns | colour and shape patterns, odd one out | A B A B -> long A B C patterns |
| Shapes | find the colour or shape, count corners and sides | 3 colours and shapes -> corners and sides |
| Letters | find the letter, fill in the missing letter of a word | first 6 letters -> 5 and 6 letter words |

Levels 1-3 are the original toddler game, unchanged. **Age groups** (3+, 5+, 7+, 9+) set every skill at once
(`PRESETS`); 3+ is the toddler game with subtract, multiply and divide off, and multiply and divide only
switch on from 7+ unless a grown-up opts in. Then each skill can be switched off (never the last one) or
nudged a level up or down. A dive only draws from the skills that are on, taking turns between them.

With **AUTO** on, each skill moves by itself: three clean puzzles in a row (no misses) raise that skill a
level, two rough ones in a row (two or more misses each) lower it; one slip changes nothing. Within a dive,
a flawless first half makes the second half one level harder (a rough one, easier). The same puzzle is not
re-drawn if it was one of the last two of that kind. Old saves (one level plus an easier/auto/harder nudge)
load as the toddler skills at that level.

Two more number puzzles live in the math family. **Which has more?** (`compare`) shows two
bubbles of fish and she pops the bigger group; level 1 asks "more" with groups up to 5, level 2
adds "fewer" (up to 7), level 3 goes to 10 with groups that can differ by just one. After a miss
the fish in both bubbles are counted out loud. **What comes next?** (`nextNumber`) hides one
number in a run: level 1 is `2 3 ?`, level 2 has four numbers and sometimes a gap in the middle,
level 3 has five (sometimes counting down) with the gap anywhere but first. Equal groups are not
asked yet, since "pop the one that is the same" needs a different interaction.

To test a specific round order, set `window.__pearlPlan = ['oddOne', ...]` before
starting the Dive scene.

## Code map

| File | What it does |
| --- | --- |
| `src/rounds.ts` | Pure round generators per kind and level (unit tested) |
| `src/skills.ts` | Puzzle skills, age presets, per-skill adapting (unit tested) |
| `src/puzzles.ts` | The grown-ups' puzzle settings screen |
| `src/data.ts` | Species, decorations, colors, number words, phrases |
| `src/sprites.ts` | Pixel-art generator (creatures, objects, backdrops, 5x7 bitmap font) |
| `src/audio.ts` | Synth sfx, soft generative music, speech |
| `src/save.ts` | localStorage save |
| `src/ui.ts` | Pixel text, panels/buttons, pearl counter, effects |
| `src/scenes/*` | Title, Tank, Dive, Catch, Shop |

## Ideas not built yet

- Parent corner (pick skills, session length, reset)
- Record your own voice for the prompts
- Lowercase letters / letter matching, more decorations and fish (add a recipe in
  `src/data.ts` and a sprite in `src/fishart.ts`)
- Installable PWA + offline cache

## Feeding and petting

- **Food jar** (top right of the tank): tap it to sprinkle flakes across the screen. Fish swim over, eat, and pop a smiley bubble.
- **Tapping empty water** still drops a single flake.
- **Petting**: rub a fish with a finger. It stops, a heart bubble floats up, and it says "Aww!". A plain tap still says its name and letter. Rubbing a fish never pans the tank.

## Deploying

Each game deploys as its own static site on its own subdomain (Pearl Divers: `pearl-divers.lunaciroverse.com`), so saves, service workers and installs stay isolated per game. Pushing to `main` builds the game in GitHub Actions and publishes it to Vercel; the one-time setup is in `scripts/vercel/README.md`. The build output is one self-contained `dist/index.html` plus the install files (manifest, icons, `sw.js`), which make the game installable on Android (Chrome menu → Install app) and playable offline. Bump `CACHE` in `public/sw.js` if you ever need to force-refresh the offline cache.

## Screen shape

The game is a fixed 240 px tall and its width follows the screen (never narrower than 4:3, up to about 20:9), so it fills a wide phone held sideways. Every scene lays itself out from the live width `W` in `src/data.ts`; backdrops are 320 px tiles mirrored across the width (`tileBg` in `src/ui.ts`). Rotating the phone re-fits and restarts the current screen. Saved decor positions stay in 320-px tank units and are stretched to the current width, so saves work on any screen shape.

## Adding more fish

Add a drawing function to `src/fishart.ts` (register it in `FISH_ART`) and one `sp(...)` line to `SPECIES` in `src/data.ts`. The fish book, catch odds, tank and tests pick it up automatically; the book adds pages as needed. Bump `MAX_FISH` if the collection outgrows it, and update the species count in `tests/collection.test.ts`.

## Pacing

A dive is **10 puzzles** (two balanced sets of five). Between puzzles there is a short, calm cruising
scene (about 3 s; about 4 s at the halfway mark) where a sea creature swims past and is named out loud.
Praise happens after every puzzle, but a pearl is only earned every second puzzle, so a dive still pays
5 pearls and the shop economy is unchanged. The top-right progress row has 5 slots: half-lit after an
odd puzzle, full after an even one.

Knobs live in `src/rounds.ts`: `ROUNDS_PER_DIVE`, `PEARL_EVERY`. Interlude lengths are in `Dive.interlude()`.

## Moving decorations between screens

Drag a decoration to the left or right edge of the screen and the tank scrolls along with it; let go and
it settles on the screen it was dropped in. New purchases land on whichever screen has the fewest
decorations (not always the last one), and the tank opens on that screen after you buy.

## Random sea events

Rare surprises make a dive feel alive. A dive has a 25% chance of one event, never more than one,
and it plays in a breather between puzzles (not the first, the halfway one, or the last):

- **Shark**: a big shark cruises past, small fish scatter, tap it and it grins.
- **Kraken**: rises from the right, sweeps its tentacles across, sinks away.
- **Fishing boat**: drops a line; fish steer clear of the hook; nobody is ever caught.
- **Surprise from above**: something plops to the floor and every fish flees with a shocked thought bubble.

Parents can turn on **Calm mode** (Parents menu) to keep the shark and kraken away. Events are planned in
`src/eventplan.ts` and drawn in `src/events.ts` / `src/eventart.ts`. For testing, set
`window.__pearlEvent = 'shark' | 'kraken' | 'boat' | 'surprise'` before starting a dive.

## Grown-ups gate

The Parents menu now opens only after solving a basic multiplication problem (both numbers under 10, like 7 X 8) on a
keypad (`src/gate.ts`). Starting over asks for a second, fresh problem. Three wrong answers lock it for a minute.

## Shop, paint and outfits

The shop has four tabs. **Decor** (now right-sized: small things stay small, the castle, ship, arch and
lighthouse are tall), **Toys** (ball the fish nudge around, bubble machine, magic chest that opens when a
fish swims by, floating ducky and toy boat), **Paint** (8 colors, bought once for 3 pearls, then free to apply
to the sub or to every decoration of a kind) and **Outfits** (flower, bow, party hat, shades, crown, worn per fish).
Everything is paid for by tapping pearls one at a time, like decor always was.

## Menu bar and parent settings

A classic-Mac style bar runs along the top of every screen with **Parents**, **Sound** (on/off, not
gated) and the name of the save being played. **Parents** is the one place a grown-up controls everything,
behind the math gate (which stays unlocked for 30 seconds once solved): **puzzles** (an age group, then each skill on/off and its
level; see Puzzle skills), **dive length** (4, 6, 8 or 10 puzzles; a pearl for
every two; default 6), Calm mode, the voice, and **Saves** (switch, rename, copy, start over). Puzzle settings and
dive length are per save. The tank's bottom dock is DIVE, BOOK, SHOP, FEED, PEARLS.

## License

MIT, see [LICENSE](LICENSE). Server components planned for later phases may be released under a separate AGPL licence.
