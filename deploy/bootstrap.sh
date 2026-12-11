#!/usr/bin/env bash
#
# First-time server setup. Safe to re-run: every step checks before acting.
#
#   cd /srv/aurelle && sudo bash deploy/bootstrap.sh
#
# What it will NOT do, because both need the Cloudflare dashboard and getting
# them wrong takes the site down: switch the SSL mode, or turn on
# Authenticated Origin Pulls. It prints what is left at the end.
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
APP_USER="${APP_USER:-aurelle}"
SERVICE="${SERVICE:-aurelle}"
SITE="${SITE:-aurelle}"
CERT_DIR="/etc/ssl/cloudflare"

step() { printf "\n\033[1m==> %s\033[0m\n" "$1"; }
fail() { printf "\n\033[31mFAILED: %s\033[0m\n" "$1" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "Run with sudo: sudo bash deploy/bootstrap.sh"

cd "$APP_DIR"

step "Checking Node"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "$NODE_MAJOR" -lt 20 ]; then
  fail "Node $NODE_MAJOR is too old. Install 22 from NodeSource:
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs"
fi
echo "Node $(node -v)"

step "Checking .env"
[ -f .env ] || fail "No .env in $APP_DIR. Copy .env.example and fill it in."
missing=""
for key in DATABASE_URL ADMIN_EMAIL ADMIN_PASSWORD SESSION_SECRET NEXT_PUBLIC_SITE_URL; do
  value="$(grep -E "^${key}=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | xargs || true)"
  [ -n "$value" ] || missing="${missing} ${key}"
done
[ -z "$missing" ] || fail "These are empty in .env:${missing}"
echo "all required keys set"

step "Creating the service user if missing"
if id "$APP_USER" >/dev/null 2>&1; then
  echo "$APP_USER exists"
else
  adduser --system --group --home "$APP_DIR" --no-create-home "$APP_USER"
  echo "created $APP_USER"
fi

step "Installing dependencies"
# --include=dev: next build needs typescript and tailwindcss, which npm skips
# when NODE_ENV=production is set.
npm ci --include=dev

step "Applying migrations"
npm run db:deploy

step "Seeding (first run only)"
ADMIN_COUNT="$(node -e '
const Database = require("better-sqlite3");
const url = require("fs").readFileSync(".env","utf8").match(/^DATABASE_URL=(.*)$/m)[1].trim().replace(/^["\x27]|["\x27]$/g,"");
const db = new Database(url.replace(/^file:/,""), { readonly: true });
try { console.log(db.prepare("SELECT COUNT(*) AS n FROM AdminUser").get().n); }
catch { console.log(0); }
db.close();
' 2>/dev/null || echo 0)"
if [ "$ADMIN_COUNT" = "0" ]; then
  npm run db:seed
else
  echo "already seeded ($ADMIN_COUNT admin account(s)) — skipping so product edits are kept"
fi

step "Building"
npm run build

step "Fixing ownership"
# The database and the upload directory must be writable by the service user.
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

step "Installing the systemd service"
sed -e "s|/srv/aurelle|$APP_DIR|g" -e "s|^User=.*|User=$APP_USER|" -e "s|^Group=.*|Group=$APP_USER|" \
  deploy/aurelle.service > "/etc/systemd/system/${SERVICE}.service"
systemctl daemon-reload
systemctl enable "$SERVICE" >/dev/null

step "Setting up TLS for Cloudflare"
mkdir -p "$CERT_DIR"
if [ -s "$CERT_DIR/origin.pem" ] && [ -s "$CERT_DIR/origin.key" ]; then
  echo "certificate already present"
  SELF_SIGNED=no
else
  # A stopgap so nginx can start. Cloudflare "Full" accepts it; "Full (strict)"
  # does not, which is why replacing it is in the closing instructions.
  openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
    -keyout "$CERT_DIR/origin.key" -out "$CERT_DIR/origin.pem" \
    -subj "/CN=ezmartx.com" >/dev/null 2>&1
  chmod 600 "$CERT_DIR/origin.key"
  echo "generated a temporary self-signed certificate"
  SELF_SIGNED=yes
fi

step "Configuring nginx"
cp deploy/nginx-cloudflare.conf "/etc/nginx/sites-available/${SITE}"
sed -i "s|/srv/aurelle|$APP_DIR|g" "/etc/nginx/sites-available/${SITE}"
ln -sf "/etc/nginx/sites-available/${SITE}" "/etc/nginx/sites-enabled/${SITE}"
# Ubuntu's default site answers every request and would shadow the shop.
rm -f /etc/nginx/sites-enabled/default
nginx -t || fail "nginx config rejected — see the output above"
systemctl reload nginx

step "Starting the app"
systemctl restart "$SERVICE"
for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "healthy after ${attempt}s"
    break
  fi
  [ "$attempt" -lt 30 ] || fail "App did not become healthy. Check: journalctl -u ${SERVICE} -n 50 --no-pager"
  sleep 1
done

SITE_URL="$(grep -E '^NEXT_PUBLIC_SITE_URL=' .env | cut -d= -f2- | tr -d '"' | xargs)"

printf "\n\033[32mThe app is running.\033[0m  %s\n" "$SITE_URL"
printf "\nStill to do, in the Cloudflare dashboard:\n"
printf "  1. SSL/TLS -> Overview -> set the mode to \"Full\"%s\n" \
  "$([ "$SELF_SIGNED" = yes ] && echo " (NOT Flexible, and not strict yet)" || echo " (strict)")"
printf "  2. DNS -> add a CNAME: name \"www\", target \"ezmartx.com\", Proxied\n"
if [ "$SELF_SIGNED" = yes ]; then
  printf "  3. SSL/TLS -> Origin Server -> Create Certificate. Save it to\n"
  printf "     %s/origin.pem and %s/origin.key, run\n" "$CERT_DIR" "$CERT_DIR"
  printf "     'sudo systemctl reload nginx', then switch the mode to Full (strict).\n"
  printf "     The certificate in place now is self-signed and only works with \"Full\".\n"
fi
printf "\nThen lock the origin so Cloudflare cannot be bypassed — see the README.\n"
