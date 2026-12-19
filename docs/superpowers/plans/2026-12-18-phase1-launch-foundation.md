# Phase 1: Launch Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Pearl Divers into a new public `lunaciro/lunaciroverse` pnpm monorepo (with its history), extract the save envelope into a shared package, and deploy it from GitHub Actions to Vercel at `pearl-divers.lunaciroverse.com`, with existing players able to carry their saves over.

**Architecture:** Ship a save export/import feature on the old origin first, so saves can cross the origin change. Then create the new repo, merge the old history in, convert it to a workspace (`apps/*`, `packages/*`), extract `packages/platform`, and deploy the built `dist` to Vercel with the CLI (prebuilt output, no Vercel-side build, no Git integration). Free games only: no accounts, backend, Stripe or Clerk.

**Tech Stack:** pnpm 12.29.0 (pinned in `packageManager`), Vite 8, Vitest 5, TypeScript (tsc from `@typescript/native`; `typescript` aliased to `@typescript/typescript6` for typescript-eslint, per `AGENTS.md`), ESLint 10, Phaser 3, GitHub Actions, Vercel CLI.

**Spec:** `docs/superpowers/specs/2026-12-18-platform-monorepo-design.md` (phase 1, "Launch posture", domain layout).

## Global Constraints

- pnpm only; never npm, never a `package-lock.json`.
- Keep `typescript` aliased to `@typescript/typescript6` and `tsc` from `@typescript/native`; do not bump `typescript` to 7.
- Lint (`--max-warnings 0`), typecheck and tests must pass after every task. Existing `eslint-disable ... -- TODO: known debt` comments stay; add no new ones.
- Existing saves must keep loading. Do not change storage keys (`pearl-dive-v1`, `pearl-dive-v1-s1..3`, `pearl-dive-slot`, `pearl-divers-settings`) or the migration logic.
- Final names: GitHub repo `lunaciro/lunaciroverse` (public), Vercel project `pearl-divers`, domain `pearl-divers.lunaciroverse.com`, package scope `@lunaciroverse/platform` (scope is my call; `private: true` until phase 5), licence MIT, copyright `Christina Branson`, 2026.
- `packages/platform`: no dependencies, no `phaser` import, no import from `apps/`.
- No secrets in the repo. Vercel token and IDs live only in GitHub Actions secrets. Gitleaks hook and CI scan stay; never `--no-verify`.
- Hosting stays thin: static output plus scripts, so a later host change is cheap. Everything in `scripts/vercel/` is driven by the Vercel CLI (confirm exact flags with `vercel <command> --help` at execution time; this plan was written without running them).
- Commits: author Christina Branson, short plain messages, ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Work directly on `main` in each repo. Do not push; Christina pushes, creates the org repo, the Vercel token and DNS records.
- Use `git mv` so history follows moves.

## Review Focus

- Importing a save file must never overwrite an existing save, must skip saves from a newer build, and must leave storage byte-for-byte unchanged when the file is garbage.
- Importing into the slot the game currently has open (storage empty but state in memory) must not be overwritten by the game's next autosave; the page reloads right after a successful import.
- A save file exported by a future format version or by a different app must be rejected, not half-imported.
- The Pearl Divers service worker and manifest must behave on the new origin: `dist` keeps `index.html`, `sw.js`, `manifest.webmanifest` and three icons at the same relative paths, and `sw.js` is not served with a long cache lifetime.
- The deploy workflow must run only for pushes to `main` in this repo (never for pull requests, where forks could trigger it) and must not print the token.
- The pre-commit hook must reach files in the nested directories, and a fresh clone must pass `pnpm install --frozen-lockfile`.
- `typecheck` must fail if `packages/platform` has a type error; lint must fail if `packages/platform` imports `phaser`.

---

## Part A: Old repo (`christinabranson/pearl-divers`), ships to the old origin

### Task 1: Save export and import

**Files:**
- Modify: `src/save.ts` (add export/import), `src/parent.ts` (new backup screen reachable from the SAVES screen)
- Test: `tests/save-transfer.test.ts`

**Interfaces:**
- Produces, exported from `src/save.ts`:
  - `interface SaveFile { app: 'pearl-divers'; format: 1; exportedAt: string; slots: (Envelope<unknown> | null)[] }` (`Envelope` is the existing type from `./platform/envelope`)
  - `type ImportResult = { ok: true; loaded: number; skipped: number } | { ok: false; reason: 'not-a-save-file' }`
  - `exportSaves(): string` returns the JSON text of a `SaveFile` holding each slot's stored envelope (`null` for an empty slot), after saving the active slot.
  - `importSaves(text: string): ImportResult`.
- Import rules (never destructive): parse and validate `app === 'pearl-divers'`, `format === 1`, and `slots` an array of at most `SLOT_COUNT`; otherwise `not-a-save-file` with no writes. Each non-null slot goes through `decode`; a result of `null` (newer or unreadable) counts as skipped. A decoded slot is written to its own index if that index is empty and not locked, else to the first empty unlocked index, else counts as skipped. Device settings are not part of the file.

- [ ] **Step 0: Prepare the repo.** `git checkout main && git pull origin main` (main already contains the envelope work via PR #9, plus `SECURITY.md` and the CodeQL workflow). Bring over the design docs: `git checkout platform-store -- docs/superpowers`, commit as "Add platform design doc and plan".
- [ ] **Step 1: Write failing tests** in `tests/save-transfer.test.ts`, reusing the `fakeStorage`/`loadWith` pattern from `tests/save-envelope.test.ts`:
  - `round trip restores every slot into a fresh device` (export from storage with slots 1 and 3 filled, import into empty storage, same data in the same slots, `{ ok: true, loaded: 2, skipped: 0 }`)
  - `never overwrites an occupied slot` (target slot 1 already holds a save: the imported slot lands in the first empty slot and the existing save's stored text is unchanged)
  - `skips what does not fit` (all four slots occupied: `loaded: 0`, `skipped` equals the number of imported slots, storage unchanged)
  - `skips a slot written by a newer build` (an envelope with `v` above `SAVE_VERSION` is skipped and counted; other slots still load)
  - `leaves a slot locked by a newer build alone` (a locked target slot is never chosen)
  - `rejects files that are not save files` (invalid JSON, `{}`, wrong `app`, wrong `format`, `slots` not an array, too many slots): result is `{ ok: false, reason: 'not-a-save-file' }` and a snapshot of storage is identical before and after
- [ ] **Step 2: Run** `pnpm test -- save-transfer` and confirm the tests FAIL because the functions do not exist.
- [ ] **Step 3: Implement** `exportSaves` and `importSaves` in `src/save.ts` to the rules above, using the existing `readSlot`, `locked`, `slotKey`, `encode` and `decode`. Import writes to storage only; it does not touch the in-memory `live` state or call `emit` per slot.
- [ ] **Step 4: Run** `pnpm test`; all tests PASS, including the existing save tests.
- [ ] **Step 5: Add the UI.** On the SAVES screen (`openSaves` in `src/parent.ts`) add a button that opens a small BACKUP screen with three buttons: SAVE TO FILE (downloads `pearl-divers-saves-YYYY-MM-DD.json` using a Blob and a temporary anchor), LOAD FROM FILE (a hidden file input, `accept="application/json,.json"`), and BACK. After `importSaves` reports `loaded > 0`, show a one-line result and then `location.reload()` so the game re-reads storage; with `loaded === 0` or a rejected file, show a short message and do not reload. The existing SAVES layout is tight (rows to y=151, buttons at y=182 and y=207), so rearrange it as needed; the pixel font only draws what `cleanName` allows (upper-case letters, digits, spaces), so keep every message to those characters.
- [ ] **Step 6: Verify** `pnpm lint && pnpm exec tsc --noEmit && pnpm test` pass. Then run `pnpm build && pnpm preview`, play a few moments to create a save, save to a file, clear site data, load the file, and confirm the save and name return. Also load a garbage `.txt` file and confirm nothing changes.
- [ ] **Step 7: Commit:** `git add -A && git commit -m "Add save export and import"`.

---

### Task 2: Ship the export/import to the old origin

**Files:** none (release checkpoint)

- [ ] **Step 1: Christina pushes `main`** and waits for the "Deploy site" workflow to go green.
- [ ] **Step 2: Verify on the live GitHub Pages site** (the old origin) with a real device: the saves screen shows the backup button, saving to a file downloads a JSON file, and the existing progress is unchanged. Keep that file somewhere safe: it is the migration path for the toddler's current tablet.
- [ ] **Step 3: Freeze the old repo.** From here on, new work goes to the new repo only; if the old repo needs an urgent fix, make it in both.

---

## Part B: New repo (`lunaciro/lunaciroverse`)

### Task 3: Create the repo and import Pearl Divers with its history

**Files:**
- Create (new repo): `LICENSE`
- Modify: `README.md` (add a "License" section)

- [ ] **Step 1: Christina creates the repo** in the `lunaciro` organization: public, no template, empty (`gh repo create lunaciro/lunaciroverse --public`). Clone it to `~/src/lunaciroverse`.
- [ ] **Step 2: First commit:** `LICENSE` with the standard MIT text, `Copyright (c) 2026 Christina Branson`. Commit "Add MIT licence".
- [ ] **Step 3: Import the history.** `git remote add old ~/src/pearl-divers && git fetch old main && git merge old/main --allow-unrelated-histories -m "Import Pearl Divers with history"`. Resolve any `README.md` conflict by keeping the Pearl Divers README and adding a "License" section (MIT; future server components are planned under a separate AGPL licence). `git remote remove old` afterwards.
- [ ] **Step 4: Verify:** `git log --follow --oneline src/save.ts | wc -l` equals the same command's count in the old repo; `pnpm install && pnpm lint && pnpm exec tsc --noEmit && pnpm test` pass at the imported root layout; `SECURITY.md` and `.github/workflows/codeql.yml` arrived with the history.
- [ ] **Step 5: Scan the whole history for secrets:** `gitleaks git --redact` over all commits; it must report no leaks before anything is pushed. The old repo is already public, so any finding is already exposed: rotate rather than rewrite.
- [ ] **Step 6: Commit anything outstanding and have Christina push.** Confirm CI and the secret scan are green on the new repo. Do not enable GitHub Pages here.

---

### Task 4: Convert to a workspace with the game in `apps/pearl-divers`

**Files:**
- Create: `pnpm-workspace.yaml`, `tsconfig.base.json`, `apps/pearl-divers/package.json`, `apps/pearl-divers/tsconfig.json`
- Move (`git mv`): `src/`, `tests/`, `public/`, `index.html`, `vite.config.ts` into `apps/pearl-divers/`
- Modify: root `package.json`, `eslint.config.js`, `pnpm-lock.yaml` (regenerated), `README.md`, `AGENTS.md`

**Interfaces:**
- Produces root scripts used later and by CI: `pnpm dev`, `pnpm build`, `pnpm single` (each `pnpm --filter pearl-divers <script>`), `pnpm lint` (`eslint . --max-warnings 0`), `pnpm typecheck` (`tsc --noEmit -p` for each package; only the app for now), `pnpm test` (`pnpm -r test`).
- Produces the app package name `pearl-divers`.

- [ ] **Step 1: Record the baseline:** `pnpm test` (note the passing count) and `pnpm single`, then `ls dist`.
- [ ] **Step 2: Create `pnpm-workspace.yaml`** with `packages: ['apps/*', 'packages/*']`.
- [ ] **Step 3: `git mv`** everything listed above, including `src/platform/` and `tests/envelope.test.ts`; the app still imports `./platform/envelope` relatively until Task 5.
- [ ] **Step 4: `tsconfig.base.json`** holds the old `compilerOptions` verbatim. `apps/pearl-divers/tsconfig.json` extends it with `"include": ["src"]`. Delete the root `tsconfig.json`.
- [ ] **Step 5: `apps/pearl-divers/package.json`:** `name: "pearl-divers"`, `private: true`, `license: "MIT"`, `type: "module"`; scripts `dev` (`vite`), `build` (`tsc --noEmit && vite build`), `single` (`tsc --noEmit && SINGLE=1 vite build`), `preview`, `test` (`vitest run`); dependency `phaser`; devDependencies `vite`, `vite-plugin-singlefile`, `vitest`, `@typescript/native` (versions copied from the root file).
- [ ] **Step 6: Root `package.json`:** rename to `lunaciroverse`, `private: true`, keep `packageManager`, `lint-staged` and `prepare: husky`; scripts as in Interfaces; devDependencies keep only `@eslint/js`, `eslint`, `globals`, `husky`, `lint-staged`, `typescript` (the alias), `typescript-eslint`, `@typescript/native`.
- [ ] **Step 7: `eslint.config.js`:** `ignores` becomes `['**/dist', '**/node_modules', '_to_delete', '**/public']`; the src block applies to `{apps,packages}/*/src/**/*.ts`; the tests block to `**/tests/**/*.ts` plus the config-file globs. Everything else unchanged.
- [ ] **Step 8: Regenerate the lockfile** with `pnpm install` (not frozen).
- [ ] **Step 9: Verify:** `pnpm lint` and `pnpm typecheck` exit 0; `pnpm test` shows the Step 1 count; `pnpm single` succeeds and `ls apps/pearl-divers/dist` lists exactly the Step 1 files.
- [ ] **Step 10: Verify the hook reaches nested files:** add `var x = 1 == 2;` to a file under `apps/pearl-divers/src/`, `git add` it, and `git commit -m x`; it must be rejected. Unstage and revert.
- [ ] **Step 11: Verify a clean install:** `rm -rf node_modules apps/*/node_modules && pnpm install --frozen-lockfile` succeeds.
- [ ] **Step 12: Docs:** README gets a short "Repo layout" section and keeps all root commands working; AGENTS.md notes the workspace, replaces `pnpm exec tsc --noEmit` with `pnpm typecheck`, and says to extract into `packages/` only when a second game needs it.
- [ ] **Step 13: Commit:** `git add -A && git commit -m "Move the game into apps/pearl-divers and set up pnpm workspaces"`.

---

### Task 5: Extract the save envelope into `packages/platform`

**Files:**
- Create: `packages/platform/package.json`, `packages/platform/tsconfig.json`, `packages/platform/src/index.ts`
- Move (`git mv`): `apps/pearl-divers/src/platform/envelope.ts` to `packages/platform/src/envelope.ts`; `apps/pearl-divers/tests/envelope.test.ts` to `packages/platform/tests/envelope.test.ts`
- Modify: `apps/pearl-divers/package.json` (dependency), `apps/pearl-divers/src/save.ts` (import line), `eslint.config.js` (boundary rule), root `package.json` (`typecheck`)

**Interfaces:**
- Consumes: root scripts from Task 4.
- Produces, exported from `@lunaciroverse/platform`: `Envelope<T>`, `Migrations`, `wrap<T>(v: number, data: T): Envelope<T>`, `isEnvelope(x: unknown): x is Envelope<unknown>`, `unwrap(raw: unknown, current: number, migrations: Migrations, bare?: number): unknown`, exactly as in the moved file.

- [ ] **Step 1: Do the moves and create the package first** (Steps 2-3), then make the boundary rule fail: add an ESLint override for `packages/platform/**/*.ts` using `no-restricted-imports` with patterns `phaser`, `phaser/*` and `**/apps/**` and a message that the platform package must stay renderer-agnostic and independent of any app. Temporarily add `import 'phaser';` to `envelope.ts`, run `pnpm lint`, and confirm it FAILS naming the rule. Remove the import.
- [ ] **Step 2: Create the package:** `name: "@lunaciroverse/platform"`, `private: true`, `license: "MIT"`, `type: "module"`, `exports: { ".": "./src/index.ts" }`, script `test` (`vitest run`), devDependency `vitest` (same version as the app), no other dependencies. Its `tsconfig.json` extends `../../tsconfig.base.json` with `"include": ["src"]`.
- [ ] **Step 3: Do the moves and create `src/index.ts`** (`export * from './envelope';`); update the moved test's import path; its assertions are unchanged.
- [ ] **Step 4: Wire the app:** add `"@lunaciroverse/platform": "workspace:*"` to the app's dependencies, change the import in `apps/pearl-divers/src/save.ts` to `'@lunaciroverse/platform'` (keep `type Migrations` as a type import), run `pnpm install`.
- [ ] **Step 5: Extend root `typecheck`** to also run `tsc --noEmit -p packages/platform`, chained with `&&`.
- [ ] **Step 6: Verify:** `pnpm test` shows the baseline count (envelope tests now run from the package); `pnpm lint`, `pnpm typecheck` and `pnpm single` pass; `grep -rn "platform/envelope" apps packages` finds nothing.
- [ ] **Step 7: Verify `typecheck` covers the package:** temporarily add `const x: number = 'a';` to `packages/platform/src/envelope.ts`; `pnpm typecheck` must FAIL. Revert.
- [ ] **Step 8: Verify saves still load:** `pnpm --filter pearl-divers test -- save-envelope save-skills save-transfer` pass.
- [ ] **Step 9: Commit:** `git add -A && git commit -m "Extract the save envelope into packages/platform"`.

---

### Task 6: CI for the workspace

**Files:**
- Modify: `.github/workflows/ci.yml`, `.github/workflows/codeql.yml` (only if its paths or languages need changing)
- Delete: `.github/workflows/pages.yml` (this repo does not use GitHub Pages)

- [ ] **Step 1: `ci.yml`:** replace `pnpm exec tsc --noEmit` with `pnpm typecheck`; keep install (`--frozen-lockfile`), lint and test.
- [ ] **Step 2: Delete `pages.yml`.** Read `codeql.yml` and confirm it still analyzes TypeScript across `apps/` and `packages/` with no hard-coded old paths.
- [ ] **Step 3: Verify locally** by running the exact CI commands in order from a clean install: `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test`.
- [ ] **Step 4: Commit:** `git add -A && git commit -m "Update CI for the workspace; drop the Pages deploy"`. After Christina pushes, confirm CI, the secret scan and CodeQL are green.

---

### Task 7: Vercel project and domain, from the CLI

**Files:**
- Create: `scripts/vercel/setup-pearl-divers.sh`, `scripts/vercel/README.md`
- Modify: `.gitignore` (add `.vercel`)

**Interfaces:**
- Produces: a Vercel project named `pearl-divers`, the domain `pearl-divers.lunaciroverse.com` attached to it, and three GitHub Actions secrets used by Task 8: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

- [ ] **Step 1: Christina creates a Vercel access token** once and logs the CLI in (`vercel login`); the token is the only value that has to be created in the dashboard. Store it with `gh secret set VERCEL_TOKEN`. Never commit it.
- [ ] **Step 2: Write `setup-pearl-divers.sh`**, safe to re-run: create the project if it does not exist (`vercel project add pearl-divers`), link it, attach the domain (`vercel domains add pearl-divers.lunaciroverse.com pearl-divers`), and print what DNS record the registrar needs. Document each command and why in `scripts/vercel/README.md`. Confirm flags against `--help` first.
- [ ] **Step 3: DNS (decision point).** If the domain's nameservers are at Vercel, DNS is automatic (`vercel dns` can manage records). If DNS is at the registrar, Christina adds the record that `vercel domains inspect pearl-divers.lunaciroverse.com` asks for (usually a CNAME for the `pearl-divers` subdomain). Record which in the README.
- [ ] **Step 4: Put the IDs in secrets:** read `orgId` and `projectId` from the gitignored `.vercel/project.json` and run `gh secret set VERCEL_ORG_ID` and `gh secret set VERCEL_PROJECT_ID`.
- [ ] **Step 5: Verify:** `vercel project ls` shows `pearl-divers`; `vercel domains inspect` shows the domain attached and DNS verified (this can take minutes after the record is added).
- [ ] **Step 6: Commit:** `git add -A && git commit -m "Add Vercel setup script for Pearl Divers"`.

---

### Task 8: Deploy workflow and security headers

**Files:**
- Create: `.github/workflows/deploy.yml`, `scripts/vercel/prepare-output.sh`
- Modify: `AGENTS.md` (Deploying section)

**Interfaces:**
- Consumes: root `pnpm single`; the secrets from Task 7.
- Produces: `.vercel/output/` (Vercel's prebuilt output layout) from `apps/pearl-divers/dist`, with a `config.json` that adds the headers below.

- [ ] **Step 1: `prepare-output.sh <app-dir>`:** copy `<app-dir>/dist` to `.vercel/output/static` and write `.vercel/output/config.json` (`version: 3`) with response headers for all routes: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. No Content-Security-Policy yet (the single-file build inlines its script); note that as follow-up.
- [ ] **Step 2: `deploy.yml`:** triggers on `push` to `main` only (no `pull_request`, no other events), with a `paths` filter for `apps/pearl-divers/**`, `packages/**`, `pnpm-lock.yaml`, `scripts/vercel/**` and the workflow itself; `permissions: contents: read`. Steps: checkout, pnpm setup, node 22, `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm single`, `scripts/vercel/prepare-output.sh apps/pearl-divers`, then `vercel deploy --prebuilt --prod --token "$VERCEL_TOKEN"` with the org and project IDs from secrets as environment variables. The token must not be echoed.
- [ ] **Step 3: Replace the Deploying section of `AGENTS.md`:** pushing to `main` deploys through `deploy.yml` to Vercel; the GitHub Pages setup note goes away.
- [ ] **Step 4: Verify the trigger rules:** read the workflow and confirm there is no `pull_request` trigger and that nothing prints a secret.
- [ ] **Step 5: First deploy.** Christina pushes. After the workflow is green, run `curl -sI https://pearl-divers.lunaciroverse.com` and expect `200` plus the four headers; `curl -sI .../sw.js` must not carry a long `max-age` and `.../manifest.webmanifest` must return JSON content. Open the site on a phone, install it as a PWA and play a round.
- [ ] **Step 6: Commit:** `git add -A && git commit -m "Deploy to Vercel from GitHub Actions; add security headers"`.

---

### Task 9: Cutover

**Files:**
- Modify (old repo): `src/parent.ts` (a "we have moved" line on the BACKUP screen), `README.md`
- Modify (new repo): `README.md`

- [ ] **Step 1: Migrate the toddler's real save.** On the tablet, open the old site, SAVE TO FILE from the BACKUP screen. Then open `https://pearl-divers.lunaciroverse.com` in Chrome, install it as a PWA, and LOAD FROM FILE. Confirm the pearls, fish, names and slots match. Keep the exported file until the old site is retired.
- [ ] **Step 2: Point the old site at the new one.** In the old repo, add a short line on the BACKUP screen naming the new address (check which punctuation the pixel font can draw; if `.` is missing, add the glyph or spell the name out) and update the old README to say the project has moved. Christina pushes; do not auto-redirect, since a redirect would strand saves on the old origin.
- [ ] **Step 3: Update the new repo's README:** the new URL, the clone URL, and a pointer to the design doc.
- [ ] **Step 4: Leave the old repo and its Pages site up** for several months. Archive the old repo only after confirming (for example on a spare browser) that archiving does not take the Pages site down.
- [ ] **Step 5: Commit** in each repo with a short message.

---

## Self-review notes

- **Spec coverage (phase 1 and launch posture):** new org repo with LICENSE (Task 3), workspaces and envelope extraction (Tasks 4 and 5), CI (Task 6), Vercel via CLI with one project per app and the subdomain (Tasks 7 and 8), save export/import and the single cutover (Tasks 1, 2 and 9). Sync, pairing, payments, the account site, the hub and the admin CLI are intentionally absent.
- **Deferred decisions kept visible:** DNS location (Task 7), CSP (Task 8), PWA tooling choice for the jigsaw game (phase 2).
- **Not in this plan:** importing the jigsaw game, `apps/hub`, and the playground domain.
