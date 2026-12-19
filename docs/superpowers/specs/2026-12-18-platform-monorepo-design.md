# Platform monorepo and business model: design

Status: draft for Christina's review. Items marked **(my call)** were not decided in conversation; change them freely.

## Intent

Pearl Divers is the first of many small games. Christina wants a shared foundation so each new game is cheap to make, safe for toddlers, and releasable in three ways:

1. **Open source:** public code, self-hostable.
2. **Freemium hosted:** her deployment of the games, with a free tier.
3. **Premium hosted:** a cheap one-time purchase that unlocks cloud sync (see "Paid sync" below). No subscriptions, on principle.

## What success means (in her order)

1. A large body of games that her kid plays and enjoys, mostly for toddlers.
2. Eventually, a supervised way for the kid to ask for a game ("two unicorns fighting") and have an AI build it from templates, with guardrails and adult oversight.
3. A resume piece: shipping AI-assisted apps that are sound on security and privacy.
4. Money is welcome, not the driver.

## Goals

- One repo where every game shares lint, tests, CI, secret scanning and security fixes.
- Shared code extracted only when a second game needs it.
- Open-source and hosted modes that don't fight each other.
- Cloud sync and paid features that don't weaken the toddler-first defaults.

## Non-goals (for now)

- Converting the games to a server framework. They stay static Phaser/Vite apps.
- Publishing npm packages before a second game has shaped their APIs.
- Building the kid game-creation system. This doc only keeps room for it.

## Anti-goals (failure even if it technically works)

- Kids have accounts, profiles, or any personal data on a server.
- Paid status is a flag the client trusts.
- A generated game can reach the main app's saves, accounts, or sync.
- Shared packages that quietly depend on hosted infrastructure, so the open-source mode is a lie.
- Abstractions guessed in advance that the second game then has to fight.
- Any subscription or recurring charge.

## Constraints

- Solo developer. Optimize for shipping (see `AGENTS.md`).
- pnpm only. TypeScript 7 / typescript-eslint split stays as documented in `AGENTS.md`.
- Gitleaks hook and CI scan stay; secrets live in deployment settings only.
- Existing saves must keep loading (the envelope and migration work already guards this).
- Parent math gate remains the boundary for grown-up settings.
- **Decided:** the code moves to a new public repo in the free `lunaciro` GitHub organization, and games are brought over one at a time. Pearl Divers is imported with its history; the jigsaw POC as a plain copy. The old repo keeps serving until each game moves.
- **Decided:** one subdomain per game, so each game is its own origin with its own `localStorage` and service worker. The account site is on its own subdomain.
- **Proposed (pending domain purchase):** `lunaciro.com` is the company site and tools guide (its own small repo, not this monorepo). The gaming arm is "the lunaciroverse" on `lunaciroverse.com`, and everything in this monorepo deploys under it: the hub (`apps/hub`, a static list of games and a guide for parents) at the root, games at `pearl-divers.lunaciroverse.com`, `jigsaw.lunaciroverse.com`, and the account site at `account.lunaciroverse.com`. The monorepo is named `lunaciroverse`. The playground uses a third, separate registrable domain, to be chosen and registered early. Accounts stay under `lunaciroverse.com` for now (company-wide accounts are possible later, but Clerk production instances may be tied to a domain, so confirm before launch).
- **Cookie rule:** cookies on the account site and any app are scoped to their own host, never to a parent domain, so one app's cookies are never sent to another.
- **Decided direction:** host on Vercel first, run entirely from CLI or API (no dashboard work), deployed from GitHub Actions with the Vercel CLI, one Vercel project per app. Keep hosting thin (static output plus one deploy script per app) so a later move, for example to Cloudflare, is cheap. Vercel's free Hobby plan is limited to non-commercial use, so a paid sync tier likely needs a paid plan; check the terms with Vercel before charging.

## Approaches considered

- **A. Monorepo with pnpm workspaces. Chosen.** One home for games, shared packages, backend and account site. Cost: a one-time restructure and a deploy pipeline per app.
- **B. Template repo, one repo per game.** Simple at first, but games drift and every security fix is repeated N times. Rejected.
- **C. Platform as a published npm package, games in separate repos.** Good for outside contributors, but adds versioning and publish overhead too early. Deferred: it can be added later by publishing packages out of A.

Backend choice: a static game plus a separate small backend, with no Next.js conversion of the games. Next.js is used only for the parent account site, where Clerk and the checkout and webhook routes need a server.

## Structure

```
apps/pearl-divers         static Vite game (moved from repo root)
apps/jigsaw               next game: upload-your-own-image jigsaw PWA (currently its own repo at ~/src/puzzle-game)
apps/<later games>        phonics munchers, routine pet
apps/account              parent site: sign-in, purchase, receipts, export/delete data
packages/platform         save envelope, settings, parent gate, audio, UI kit
packages/sync             generic save/settings sync client with a storage-adapter interface
packages/pairing          later: device pairing, routines, schedules, realtime (routine game only)
apps/routine-pet          later: child's tablet game (tamagotchi-style routine penguin)
apps/routine-parent       later: parent's phone controller (ordinary UI, sign-in required)
supabase/                 schema, migrations, row-level-security policies
docs/
```

Game-specific code (scenes, art, puzzle content) stays in each app. `packages/platform` starts with what is already generic: `src/platform/envelope.ts`, and likely `settings`, `gate`, `audio` and `ui` after a read-through. Everything else waits for the second game.

## The three modes

| Mode | What it is | Requirements |
|---|---|---|
| Open source | Public repo; self-host or fork | Licence; packages with no hidden hosted dependency; docs for running your own backend |
| Freemium hosted | Her deployment, free tier | Per-app deploys; the Supabase project; local-first play with optional sync |
| Premium hosted | One-time purchase unlocks sync | Stripe Checkout; server-side entitlement; account site |

Boundaries that keep the modes compatible:

- `platform` knows nothing about accounts or payment and works fully offline. That is the free and open baseline.
- `sync` talks to a storage adapter interface. The Supabase adapter is one implementation; the schema and policies ship in the repo so a self-hoster can run their own. What premium sells is that Christina runs it, backs it up and supports it.
- Entitlements ("is this account paid?") are decided by the server and never stored as a client flag. The open-source build grants everything when the user runs their own backend.
- Stripe keys and production config never enter the repo.

## Backend and privacy

- **Only parents have accounts (anti-goal guard).** Kids never log in. Saves attach to a parent account; this keeps the design clear of the strictest children's-privacy rules and fits the existing parent gate.
- **Decided: Clerk for owner sign-in, Stripe for payments.** Supabase (my call) provides Postgres and row-level security, accepting Clerk-issued tokens (integration to be confirmed early). Clerk covers owner sign-in only; device tokens are our own (random, stored hashed, checked by our API). A few small serverless functions handle Stripe webhooks. Stripe-hosted Checkout takes the one-time payment, so the apps never touch card data.
- The sync API stores one envelope per account and slot and returns the stored version. The existing version envelope and "never overwrite a save from a newer build" rule carry over to conflict handling.
- The account site must offer data export and account deletion.

## Paid sync: one-time purchase

- **Decided:** a parent pays once and the account is permanently entitled to sync. No subscription, no renewals, no card kept on file for charging later.
- **Flow:** everyone starts free with local saves and no account. The owner signs in by email magic link on the account site only (never inside a game) and pays through Stripe Checkout. A webhook marks the account entitled. In a game's Parents menu (behind the math gate), "Back up and sync" shows a short pairing code; the owner claims it on the account site (or in the parent app) and names the device. The game then holds a narrow device token. It asks the server whether the account is entitled and caches a short-lived signed answer; the client never holds a trusted paid flag. On a second device, pair it the same way and the save downloads.
- **One account, all games (my call):** the purchase belongs to the parent account, not a single game. Pearl Divers is the first game with sync; the jigsaw game stays free with no payment code and can join the same account later at no extra cost to the player.
- **No sign-in inside games:** every game device, including the owner's own phone, pairs by code and holds a narrow device token. Games have no login screens, and the owner's full session never sits in a game a toddler could pick up. Because each game is its own origin, each game on a device pairs separately (about 20 seconds); when claiming a code the owner can pick an existing device name so the list stays grouped.
- **What the account site does:** sign-in, purchase and receipts, data export, account deletion, and a **Devices** page: a list of paired installs (device name, app, role, last seen) with rename, revoke and "pair a new device". Pairing a sync device needs the `sync` entitlement; pairing a `child` or `parent` device needs `pairing`. Without the entitlement the page shows a locked state. No plan management.
- **Refunds:** a refund revokes the entitlement. Local play is never affected.
- **Service promise (wording to settle before launch):** sync runs "for as long as the service runs". Before shutting it down, give notice, keep export available, and point to the self-hosting docs. The open-source licence is the escape hatch.
- **Taxes (open):** one-time digital sales still carry sales tax or VAT duties. Choose between Stripe plus Stripe Tax and a merchant-of-record service (Paddle, Lemon Squeezy) before taking a first payment.
- **App stores:** a PWA installed from the web does not use store billing. Wrapping a game as a native app would bring store payment rules.
- **Origin change and saves:** `localStorage` belongs to an origin, so moving Pearl Divers from its personal GitHub Pages address to its own subdomain changes the origin and existing saves will not carry over by themselves. Add a save export/import feature to the old site (the envelope makes this easy) and do the move once.

## Accounts and payments in detail

- **Source of truth:** our database decides who has what. The join key is the Clerk user ID, never email. Email lives only in Clerk and Stripe, which keeps personal data out of our tables.
- **Checkout:** the account site's server creates the Stripe Checkout session for a signed-in owner, with the Clerk user ID as `client_reference_id` and the email prefilled. No guest purchases. Prices are referenced by Stripe **lookup keys** (for example `sync_lifetime`), stable across test and live mode; a config file in the repo maps each lookup key to the features it grants.
- **Webhook:** verify the signature; record the event id for deduplication; on `checkout.session.completed` with `payment_status = paid` write a purchase and grant entitlements; on refund or dispute events revoke them. Delayed payment methods are handled via the async payment events.
- **Data model:** `households(id, owner_clerk_user_id)`, `purchases(household_id, stripe_session_id unique, payment_intent, price_lookup_key, amount, status)`, `entitlements(household_id, feature, purchase_id nullable for comps, granted_at, revoked_at)`, `stripe_events(id)`, `admin_actions(actor, action, household_id, detail, at)`, plus `devices`.
- **Customer view:** the account site lists purchases (product, date, amount, receipt link from Stripe) and the features each unlocks, with a Buy button for anything not owned, next to the Devices page.
- **Support view (maintainer):** an admin CLI run locally with keys from the environment, never in the repo. `lookup <email>` resolves the Clerk user, then prints household, purchases, entitlements, devices and matching Stripe payments; `lookup --stripe <pi_…>` and `--clerk <user_…>` work in reverse; `reconcile <checkout_session_id>` re-fetches a session from Stripe and re-applies it (idempotent, fixes a missed webhook); `grant` and `revoke` handle comps and goodwill refunds; `transfer` moves a household to a new Clerk user after a manual identity check. Every action writes to `admin_actions`. The Stripe and Clerk dashboards remain available for ad-hoc lookups.
- **Edge cases:** a different email entered at checkout does not matter (join on Clerk user ID); duplicate or missed webhooks are covered by deduplication and `reconcile`; refunds revoke entitlements without affecting local play.
- **Consequences of Clerk:** `apps/account` is a real server app (checkout and webhook routes), so Next.js is now the practical choice, since Clerk's best support is there. Clerk pricing and free-tier limits are unchecked; verify before launch.

## Sync vs. pairing (two separate things)

- **Cloud sync** is generic: any game can use it to back up and restore one household's saves and settings. Pearl Divers is the first.
- **Pairing and parental control** is rare and separate. A parent's phone schedules routine tasks ("toy cleanup", "brush teeth", "goodnight") that run on the child's tablet, and the tablet reports completions back. Only the routine game needs it; Pearl Divers and the jigsaw game never touch it. It is not designed in detail yet.
- **Shared foundation:** one **owner account** (a parent who signs in with email and holds the purchase), and **named feature entitlements** on it (`sync`, `pairing`). Internally all data is keyed by a `household_id`, with one owner for now; users only see "your account". This lets a second owner or an ownership transfer be added later without a migration. A purchase grants one or more features, so pairing can be priced separately, bundled with the routine game, or folded in later without code changes.
- **Decided: devices with roles, not extra accounts.** The second parent never needs an account. Every game device pairs the same way, with a role the owner chooses when claiming: the new device shows a short code (on the tablet, behind the math gate); the owner, signed in on their phone, claims it and picks a role; the device receives a revocable token tied to the household. Roles:
  - `player` (any generic game, e.g. Pearl Divers on any device): syncs that game's saves and settings.
  - `child` (the tablet): runs the game and routines, reports completions.
  - `parent` (the other parent's phone): creates and edits routines, sends "start now", sees completions.
  - The owner alone handles purchases, data export and account deletion, and pairing or revoking devices.
- The parent app therefore has two ways in: owner sign-in (email, outside any game) and a paired `parent` device. A `parent` token is a long-lived credential and must be scoped by row-level security to exactly that list; a lost phone is handled by the owner revoking it.
- **Known weakness:** the owner is a single point of failure. If they lose access to their email, other devices cannot be re-paired. Adding a second owner is a later feature the `household_id` keying keeps cheap.
- The child never has an account.
- **Schedules run on the tablet:** the phone writes routines and schedules to the server; the tablet downloads them and runs them from its own clock, so a routine works if wifi drops. Live "start now" taps use a realtime channel, with web push as a nudge. Completions flow back to the phone.
- **Two kinds of data:** device state (the penguin) is a save blob and uses the sync envelope. Routines, schedules and completion events are shared records the server is authoritative for, with a typed message format shared by the child app and the parent app.
- **Free baseline:** the routine game works fully without pairing, with a parent setting routines on the tablet itself behind the math gate. Pairing is the optional upgrade.
- **Optional for self-hosters:** pairing's tables and realtime channel live in their own module of `supabase/`, so people running only the other games do not need them.
- **Privacy:** a household schedule reveals when a child sleeps and where she is, so it needs row-level security per household, revocable devices, and minimal child data (no real name required).
- Pearl Divers' sync design should still include household and device-token identity from the start, since adding households later would mean migrating everything.

## Kid-made games (later, outside this work)

- **Decided:** the playground has its own domain and origin, and shares code with the main apps only through published npm packages. It likely lives in its own repo. It has no access to the main apps' `localStorage`, accounts or sync API.
- Packages it consumes must be MIT, contain no secrets, and have no hook into accounts or sync. Pure utilities only. This pulls publishing of those few packages ahead of phase 5, so their APIs need to be stable sooner.
- **Direction (my call):** the AI generates declarative game configs (sprites, rules, scenes) that a fixed engine runs, instead of arbitrary code. That is what makes guardrails enforceable. This is only a direction, to be settled in its own design.
- This implies game-engine pieces should be built as packages and not left inside Pearl Divers.

## Licensing

Christina is leaning toward true open source (an OSI-approved licence), and is checking with her partner. The choice can wait: until the first public release or the first outside contribution it can be changed freely. After that, restricting is limited to new versions, and requires owning all copyright (a CLA for outside contributors). Options:

- MIT for everything: maximum adoption, but anyone may run a competing hosted version.
- MIT for the client packages and games, AGPL for the server pieces (sync backend, account site): keeps the games and libraries easy to reuse while discouraging closed hosted clones. My recommendation. Shared packages stay MIT so the playground can use them without becoming AGPL.

Hand-made assets (art files, voice recordings), if added later, may need a separate licence so the code licence does not give away content that could drive paid packs. Current art is procedural code and follows the code licence.

## Launch posture

**Decided: start slow, build and plan for the future.** The first public release is free games only: hosted on Vercel's free tier, local saves with export/import, no accounts, no backend, no Stripe, no Clerk. Everything in "Paid sync", "Sync vs. pairing" and "Accounts and payments" is design only until the free games are live and in use.

Build now only what is expensive to change once players exist:
- final subdomain names (saves belong to an origin, so the origin change happens once, at cutover);
- per-game namespaced storage keys;
- the versioned save envelope (done) and save export/import;
- storage behind small interfaces, and no hidden dependency on hosted services, so a sync adapter can slot in later.

Defer: sync, pairing, households and device tokens, entitlements, the account site, Stripe, Clerk and the admin CLI. Keep the Vercel free tier until charging begins, then revisit its non-commercial terms.

## Phases

1. **Foundation:** create the new repo in the `lunaciro` organization with a LICENSE, pnpm workspaces, lint, CI and the gitleaks hook; import Pearl Divers with history into `apps/pearl-divers`; extract `envelope` into `packages/platform`; add save export/import to the old site; set up Vercel (one project per app, a setup script of CLI commands, a deploy workflow in GitHub Actions) and the subdomain; cut over once.
2. **Second game:** bring the jigsaw game into the workspace. It is an early proof of concept, so import it as a plain copy without history and change it freely to fit the shared setup. It is the first real test of what is shared. It does not use Phaser, so only renderer-agnostic code can be shared (save envelope, settings, parent gate, PWA setup), not Phaser scenes, audio or UI. Extract only what it actually needs.
3. **Sync (deferred until the free games are live):** `supabase/` schema and policies, `packages/sync` with the adapter interface, parent sign-in, opt-in sync in the Parents menu.
4. **Payments (deferred):** Stripe Checkout for the one-time purchase, a webhook that sets the entitlement, `apps/account` (receipts, export, delete).
5. **Publishing:** publish `platform` and `sync` to npm with Changesets once the APIs have survived the second game and a few real releases.
6. **Playground:** its own design, after the above.

## Notes from the second game

- The jigsaw game is a plain-canvas Vite app, not Phaser, and it uses `vite-plugin-pwa`, while Pearl Divers has a hand-written `public/sw.js`. Phase 2 should pick one PWA approach for all games. Lean (my call, unverified): `vite-plugin-pwa` everywhere, since it generates and versions the cache instead of each game maintaining a hand-written worker; first check it works with Pearl Divers' single-file build (`SINGLE=1`). The jigsaw POC conforms to whatever is chosen.
- The package split should be by renderer-agnostic vs. Phaser-specific, so `platform` stays usable by non-Phaser games. A `platform-phaser` package may follow if Phaser games share enough UI.
- Users upload their own images. Images stay on the device by default. Syncing uploaded photos (storage cost, children's photos, moderation) is a separate privacy decision that this doc does not make: v1 sync covers saves and settings, not uploaded images.
- Order of games: jigsaw, then the phonics game. The routine pet game is not yet scheduled.

## Left to the builder

- Exact workspace layout details, and the Vercel project settings and deploy script details.
- Which of `settings`, `gate`, `audio`, `ui` are generic enough to move in phase 1.
- Sync conflict policy details beyond "never overwrite a newer version".
- Price, and what free sync limits (if any) apply.
- Admin CLI details and where it lives in the workspace (for example `tools/admin`).

## Open questions for Christina

1. Licence: an open-source licence is assumed; MIT for games and shared packages is settled in practice, and AGPL for the server pieces is still to confirm.
2. ~~Domains~~ Decided: the playground gets its own domain; the games share one.
3. ~~Which game is second?~~ Jigsaw, then phonics.
4. Register `lunaciroverse.com` (and the playground domain); check the names for trademark conflicts. Where they are registered and where DNS lives decides how scripted the domain setup can be. Also confirm whether Clerk production instances are tied to one domain, which decides where accounts should live.
5. Tax handling: Stripe Tax, or a merchant-of-record service?
6. Vercel terms: confirm with Vercel support (or move static hosting) before charging for sync.
7. ~~Owner recovery~~ Mostly settled: Clerk is passwordless (email code or magic link, passkeys optional), so recovery means regaining email access. After purchase, nudge the owner to add a backup email or a passkey. Residual lockouts go through a manual support check (Stripe receipt, amount and date) and an admin `transfer` command that attaches the purchase to a new Clerk user, with an audit-log entry.
8. Pairing pricing: its own purchase, bundled with the routine game, or included with sync? (Entitlements are designed so any answer works.)
