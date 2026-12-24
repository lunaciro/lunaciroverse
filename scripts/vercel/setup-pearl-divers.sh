#!/usr/bin/env bash
# Creates the Vercel project for Pearl Divers, links this checkout to it, and attaches the domain.
# Safe to re-run. Needs `vercel login` first (see README.md). Pinned CLI version: keep in sync with deploy.yml.
set -euo pipefail

PROJECT="pearl-divers"
DOMAIN="pearl-divers.lunaciroverse.com"
VERCEL="pnpm dlx vercel@69.6.0"
# Optional: VERCEL_SCOPE=<team-slug> if you deploy under a team instead of your personal account.
SCOPE_ARGS=()
if [[ -n "${VERCEL_SCOPE:-}" ]]; then SCOPE_ARGS=(--scope "$VERCEL_SCOPE"); fi

cd "$(dirname "$0")/../.."

echo "== Logged in as:"
$VERCEL whoami ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"}

echo "== Project ($PROJECT)"
if $VERCEL project inspect "$PROJECT" ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"} >/dev/null 2>&1; then
  echo "exists, leaving it alone"
else
  $VERCEL project create "$PROJECT" ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"}
fi

echo "== Linking this checkout (writes .vercel/project.json, which is gitignored)"
$VERCEL link --yes --project "$PROJECT" ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"}

echo "== Domain ($DOMAIN)"
if ! $VERCEL domains add "$DOMAIN" "$PROJECT" ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"}; then
  echo "domains add did not succeed (it may already be attached); checking its state instead"
fi
# verify exits non-zero until DNS is set up; it prints what to fix, including the CNAME target.
$VERCEL domains verify "$DOMAIN" --project "$PROJECT" ${SCOPE_ARGS[@]+"${SCOPE_ARGS[@]}"} || true

cat <<MSG

== Next
1. DNS is at Namecheap. Add the CNAME that the verify output above asks for (host "pearl-divers").
   If the output does not show the target, it is under the dashboard: Project pearl-divers, Settings, Domains.
   See scripts/vercel/README.md for the exact Namecheap clicks.
2. Re-run:  $VERCEL domains verify $DOMAIN
3. Put the IDs in GitHub secrets (see README.md, "Secrets").
MSG
