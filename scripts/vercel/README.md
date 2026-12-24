# Hosting Pearl Divers on Vercel (CLI only)

Each game is its own Vercel project on its own subdomain, so every game gets its own origin
(separate `localStorage`, service worker and install scope). CI builds the game; Vercel only serves
the finished static files (`vercel deploy --prebuilt`), so a later move to another host is cheap.

The Vercel CLI is pinned to `69.6.0` (run through `pnpm dlx`); the same version is used in
`.github/workflows/deploy.yml`. Flags below were read from that version's `--help`. Nothing here has
been run against a real account yet, so treat the first run as the test.

## One-time setup

1. **Log in** (opens a browser once): `pnpm dlx vercel@69.6.0 login`
2. **Run the setup script** from anywhere in the repo: `scripts/vercel/setup-pearl-divers.sh`
   (set `VERCEL_SCOPE=<team-slug>` first if you deploy under a team). It creates the project if
   missing, links this checkout (writes the gitignored `.vercel/project.json`) and attaches
   `pearl-divers.lunaciroverse.com`. It is safe to re-run.
3. **DNS at Namecheap.** The domain's DNS lives at Namecheap, so Vercel cannot create the record for
   you. In Namecheap: Domain List, Manage, **Advanced DNS**, **Add New Record**:
   - Type `CNAME Record`, Host `pearl-divers`, Value: the target the script's
     `domains verify` output asks for. Vercel gives each project its own target (like
     `<hash>.vercel-dns-017.com`); do not assume `cname.vercel-dns.com`. If the output does not
     show it, look under the dashboard's Project, Settings, Domains. TTL Automatic.
   - Delete any other record already using the host `pearl-divers`.
   - Then run `pnpm dlx vercel@69.6.0 domains verify pearl-divers.lunaciroverse.com`.
     DNS can take a few minutes. Vercel issues the HTTPS certificate once it verifies.
   Each new game needs one more CNAME with its own host name.
4. **Secrets.** `vercel login` sessions cannot create tokens, so make a classic token once in the
   dashboard: Account, Settings, Tokens (https://vercel.com/account/tokens), scoped to the account or
   team that owns the project. It is shown once; never commit it or paste it into chat or an issue.
   Then, from the repo root (the IDs come from `.vercel/project.json`, which the setup script wrote):
   ```
   gh secret set VERCEL_TOKEN --repo lunaciro/lunaciroverse          # paste the token at the prompt
   gh secret set VERCEL_ORG_ID --repo lunaciro/lunaciroverse --body "$(jq -r .orgId .vercel/project.json)"
   gh secret set VERCEL_PROJECT_ID --repo lunaciro/lunaciroverse --body "$(jq -r .projectId .vercel/project.json)"
   ```

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml` (lint, typecheck, test, `pnpm single`,
`prepare-output.sh`, `vercel deploy --prebuilt --prod`). It never runs on pull requests.

`prepare-output.sh <app-dir>` copies `<app-dir>/dist` into `.vercel/output/static` and writes
`config.json` with `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and
`Permissions-Policy` headers, plus a no-cache rule for `sw.js` so the service worker updates promptly.
No `Content-Security-Policy` yet (the single-file build inlines its script); that is a follow-up.

## Check a deploy

```
curl -sI https://pearl-divers.lunaciroverse.com/          # 200 plus the four headers
curl -sI https://pearl-divers.lunaciroverse.com/sw.js     # cache-control: max-age=0, must-revalidate
curl -sI https://pearl-divers.lunaciroverse.com/manifest.webmanifest   # JSON content type
```

Then open it on a phone, install it as an app and play a round.

## Vercel plan

The free Hobby plan is for non-commercial use. That is fine for free games; read Vercel's terms and
consider Pro before charging for anything.
