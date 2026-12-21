# Working on Pearl Divers

Solo project (Christina). Optimize for getting code out, not for process.

## Workflow
- Work directly on `main`. Do not create branches or PRs unless asked.
- Commit as soon as a change works; small or big, whatever is natural. Plain, short commit messages are fine (no conventional/semantic commits).
- Commit as Christina Branson <clbranson@gmail.com>. Never use a placeholder email (Vercel blocks deploys on bad author emails).
- Don't ask permission for routine steps (editing, running tests, committing). Ask only for things that are hard to undo or genuinely ambiguous.
- If the sandbox can't push (GitHub blocks it in some environments), commit locally and say so; Christina pushes.

## Tooling
- pnpm is the package manager (version pinned in `package.json`); do not use npm or commit a `package-lock.json`.
- Gitleaks (a system binary, not an npm dependency) scans staged changes in a Husky pre-commit hook (`brew install gitleaks`; the hook is installed by `pnpm install`) and again in CI (`.github/workflows/gitleaks.yml`). Allowlist false positives in `.gitleaks.toml`; don't bypass with `--no-verify`.

## Checks before committing
- ESLint is configured in `eslint.config.js` (typescript-eslint, type-aware). `typescript` is aliased to `@typescript/typescript6` so typescript-eslint works; `tsc` still comes from `@typescript/native` (TS 7). Don't bump `typescript` back to 7 until typescript-eslint supports it.
- `complexity` (max 25) and `max-depth` (max 4) are errors. Known violations have `eslint-disable-next-line ... -- TODO: known debt`; grep for that to find refactor targets, and don't add new ones.
- This is a pnpm workspace: games live in `apps/`, shared code in `packages/`. Extract into `packages/` only when a second game needs it. Root commands (`pnpm dev`, `pnpm build`, `pnpm single`) run the Pearl Divers app.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` should pass. A Husky pre-commit hook lints staged files; CI (`.github/workflows/ci.yml`) runs all three on every push. Fix failures rather than skipping tests.
- Look at UI changes in the browser (`pnpm build`, `pnpm preview`) when feasible.

## Deploying
- Pushing to `main` runs `.github/workflows/deploy.yml`, which lints, tests, builds (`pnpm single`), packages the output with `scripts/vercel/prepare-output.sh` and deploys it to Vercel with `vercel deploy --prebuilt`. It never runs on pull requests.
- One Vercel project per app, one subdomain per game. DNS is at Namecheap; setup steps and secrets are in `scripts/vercel/README.md`. Nothing build-related is committed, and no token or ID belongs in the repo (they live in GitHub Actions secrets).

## Project notes
- Phaser 3 + TypeScript + Vite; all art is procedural pixel art (no image assets).
- Built for a toddler first; grown-up settings sit behind the math gate in the Parents menu. Keep default behavior toddler-friendly.
- See README.md for how the game, puzzle skills and saves work.
