#!/usr/bin/env bash
# Usage: scripts/vercel/prepare-output.sh <app-dir>
# Packages <app-dir>/dist into Vercel's prebuilt output layout (.vercel/output) and adds security headers.
# The build itself happens in CI; Vercel only serves the static files.
set -euo pipefail

APP_DIR="${1:?usage: prepare-output.sh <app-dir>}"
cd "$(dirname "$0")/../.."

if [[ ! -f "$APP_DIR/dist/index.html" ]]; then
  echo "error: $APP_DIR/dist/index.html not found; run the build first" >&2
  exit 1
fi

rm -rf .vercel/output
mkdir -p .vercel/output/static
cp -R "$APP_DIR/dist/." .vercel/output/static/

# Routes with "continue" add headers and then fall through to the static files.
# No Content-Security-Policy yet: the single-file build inlines its script (follow-up).
cat > .vercel/output/config.json <<'JSON'
{
  "version": 3,
  "routes": [
    {
      "src": "/(.*)",
      "headers": {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Frame-Options": "DENY",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
      },
      "continue": true
    },
    {
      "src": "/sw.js",
      "headers": { "Cache-Control": "public, max-age=0, must-revalidate" },
      "continue": true
    }
  ]
}
JSON

echo "Prepared .vercel/output from $APP_DIR/dist"
