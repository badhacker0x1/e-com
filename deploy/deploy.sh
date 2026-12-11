#!/usr/bin/env bash
#
# Deploy the current branch to this server.
#
#   cd /srv/aurelle && ./deploy/deploy.sh
#
# Safe to re-run. Stops at the first failure rather than leaving the site
# half-updated.
set -euo pipefail

SERVICE="${SERVICE:-aurelle}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3000/api/health}"

cd "$(dirname "$0")/.."

echo "==> Backing up the database first"
# Taken before migrations, so a bad migration is recoverable.
npm run db:backup

echo "==> Fetching changes"
git pull --ff-only

echo "==> Installing dependencies"
# --include=dev is required, not optional: next build needs typescript and
# tailwindcss, which live in devDependencies, and npm ci silently omits those
# when NODE_ENV=production is set in the environment.
npm ci --include=dev

echo "==> Applying migrations"
# db:deploy, never db:migrate. `prisma migrate dev` is a development command:
# it is interactive, it tries to author new migrations, and when it detects
# drift it offers to reset the database — which here means deleting every
# order. `prisma migrate deploy` only applies migrations that are pending.
npm run db:deploy

echo "==> Building"
npm run build

echo "==> Restarting ${SERVICE}"
sudo systemctl restart "${SERVICE}"

echo "==> Waiting for the app to come back"
for attempt in $(seq 1 30); do
  if curl -fsS "${HEALTH_URL}" > /dev/null 2>&1; then
    echo "Healthy after ${attempt}s."
    exit 0
  fi
  sleep 1
done

echo "The app did not become healthy within 30s." >&2
echo "Check: journalctl -u ${SERVICE} -n 50 --no-pager" >&2
exit 1
