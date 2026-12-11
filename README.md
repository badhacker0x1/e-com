# Aurelle — storefront and admin

A beauty and skincare shop for the Bangladesh market: guest checkout, cash on
delivery plus manual bKash/Nagad, and an admin dashboard for orders and
products.

The store is **Daisielle**; the domain is **ezmartx.com**. Those are
independent on purpose. Store identity lives in `lib/brand.ts`.

## Stack

| Piece | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, Turbopack) |
| UI | React 19, Tailwind CSS v4 (CSS-first `@theme`) |
| Database | SQLite via Prisma 7 with the better-sqlite3 driver adapter |
| Auth | bcrypt password hashing, signed JWT session cookie (jose) |
| Tests | Vitest, against a real database built from the migrations |

## Getting started

```bash
npm install
cp .env.example .env     # then fill it in — see below
npm run db:migrate
npm run db:seed
npm run dev
```

### Environment

| Key | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | `file:./dev.db` locally |
| `ADMIN_EMAIL` | yes (to seed) | The admin account the seed creates |
| `ADMIN_PASSWORD` | yes (to seed) | Use a long random value |
| `ADMIN_NAME` | no | Display name, defaults to "Store Owner" |
| `SESSION_SECRET` | yes | Signs the admin session cookie, 32+ random bytes |
| `NEXT_PUBLIC_SITE_URL` | production | Canonical origin. **Until set, robots.txt disallows everything** so a preview is never indexed |
| `NEXT_PUBLIC_META_PIXEL_ID` | no | Enables the Meta pixel. Omit and no third-party request is made |
| `NEXT_PUBLIC_CLARITY_ID` | no | Enables Microsoft Clarity, same |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Full test suite |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:migrate` | Create and apply a migration — **local development only** |
| `npm run db:deploy` | Apply pending migrations — **use this on the server** |
| `npm run db:seed` | Seed catalogue and admin account |
| `npm run db:reset` | **Destroys and rebuilds** the local database |
| `npm run db:studio` | Prisma Studio |
| `npm run db:backup` | Consistent snapshot into `backups/` |
| `npm run db:orders` | Print the most recent order |

## How it is put together

A few decisions that are not obvious from the file tree:

- **Money is integer minor units (poisha) everywhere.** Never floats. `lib/money.ts`
  owns formatting and the shipping rules.
- **`lib/pricing.ts` is the only pricing authority.** The browser cart stores
  product ids and quantities; every price is re-read from the database. Prices
  in localStorage are display-only.
- **Stock cannot be oversold.** Decrements run with a `stock >= quantity` guard
  inside the order transaction; a losing concurrent checkout rolls back.
- **Order history is immutable.** Order items snapshot name, variant, image and
  unit price, so editing a product never rewrites past orders. Products are
  deactivated, never deleted.
- **The admin proxy is not the security boundary.** `proxy.ts` redirects
  anonymous visitors, but every admin page and mutation independently checks
  the session against the database.
- **Cached catalogue, invalidated by tag.** Admin writes call
  `revalidateTag("catalog", "max")`.

## Deploying

This project is set up for a **VPS** — Hostinger's VPS tier, DigitalOcean,
Vultr or similar, around $5–7/month. Everything below assumes that.

**Hostinger *shared* hosting cannot run this.** It serves PHP and static
files; Next.js needs a Node process. The reference site gets away with shared
hosting because it is a static export — this app has a database, sessions and
server routes.

> Moving to Vercel later would mean replacing SQLite with Turso or Neon and
> moving uploads to blob storage, because its filesystem is read-only.

**Node 20.19+, 22.12+ or 24+** is required (Prisma 7 is the stricter of the
two; Next 16 wants 20.9+). Install it from NodeSource rather than Ubuntu's
default repository, which ships an older version:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Giving the server access to this repository

The repository is **private**, so the VPS cannot clone it without
credentials. Use a deploy key — it grants read access to this one repository
and nothing else, which a personal access token would not.

On the server, as the user that will run the app:

```bash
ssh-keygen -t ed25519 -C "aurelle-vps" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

Add that public key at **Settings → Deploy keys → Add deploy key** on
`github.com/badhacker0x1/e-com`. Leave "Allow write access" unchecked: the
server only ever pulls.

Then clone over SSH rather than HTTPS:

```bash
git clone git@github.com:badhacker0x1/e-com.git /srv/aurelle
```

### First-time setup, in one command

```bash
cd /srv/aurelle && sudo bash deploy/bootstrap.sh
```

It checks Node and `.env`, creates the service user, installs dependencies,
migrates, seeds on the first run only, builds, fixes ownership, installs the
systemd unit and the nginx site, removes Ubuntu's default site, starts the app
and waits for `/api/health`. Safe to re-run — every step checks before acting.

It deliberately does not change your Cloudflare SSL mode or enable
Authenticated Origin Pulls: both need the dashboard, and enabling the second
one before the first takes the site down. It prints what is left at the end.

### First-time setup, step by step

```bash
# as root: create a user that is not root to run the app
sudo adduser --system --group --home /srv/aurelle aurelle

# as that user — see the deploy key step above first
git clone git@github.com:badhacker0x1/e-com.git /srv/aurelle && cd /srv/aurelle

# --include=dev is required: next build needs typescript and tailwindcss,
# which npm omits if NODE_ENV=production is set in the environment
npm ci --include=dev
cp .env.example .env            # fill it in, including NEXT_PUBLIC_SITE_URL
npm run db:deploy               # NOT db:migrate — see the commands table
npm run db:seed                 # first time only — creates the admin account
npm run build
```

Install the service and the web server:

```bash
sudo cp deploy/aurelle.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now aurelle

sudo cp deploy/nginx.conf /etc/nginx/sites-available/aurelle
sudo ln -s /etc/nginx/sites-available/aurelle /etc/nginx/sites-enabled/

# Ubuntu's nginx ships an enabled default site that answers every request
# first. Leave it in place and you get the "Welcome to nginx" page instead of
# the shop.
sudo rm -f /etc/nginx/sites-enabled/default

sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d ezmartx.com -d www.ezmartx.com
```

### If you put Cloudflare in front

Use `deploy/nginx-cloudflare.conf` instead of `deploy/nginx.conf`, and **skip
certbot** — a Cloudflare Origin Certificate replaces it, is free, and lasts 15
years with nothing to renew.

1. Cloudflare dashboard → **SSL/TLS → Overview** → set the mode to
   **Full (strict)**.
2. **SSL/TLS → Origin Server → Create Certificate**. Save the certificate to
   `/etc/ssl/cloudflare/origin.pem` and the key to
   `/etc/ssl/cloudflare/origin.key`.
3. Fetch the Cloudflare Origin CA root, which lets nginx reject anything that
   did not come through Cloudflare:

   ```bash
   sudo mkdir -p /etc/ssl/cloudflare && sudo curl -o /etc/ssl/cloudflare/origin-ca.pem \
     https://developers.cloudflare.com/ssl/static/authenticated_origin_pull_ca.pem
   ```

4. Cloudflare dashboard → **SSL/TLS → Origin Server** → turn on
   **Authenticated Origin Pulls**.

**Never use the "Flexible" SSL mode.** It sends plaintext from Cloudflare to
your server, and the HTTP→HTTPS redirect in the nginx config would bounce
against it forever — the classic Cloudflare redirect loop.

**Why the origin must be locked to Cloudflare.** The app identifies clients
for rate limiting from `CF-Connecting-IP`, which Cloudflare always overwrites.
That is only trustworthy while requests cannot reach the server any other way.
Authenticated Origin Pulls enforces it; a firewall restricted to
[Cloudflare's ranges](https://www.cloudflare.com/ips/) does the same job.

The IP ranges in `deploy/nginx-cloudflare.conf` were current when written.
Refresh them occasionally:

```bash
curl -s https://www.cloudflare.com/ips-v4 | sed 's|^|set_real_ip_from |;s|$|;|'
```

### Close the origin to direct traffic

Proxying through Cloudflare hides your server's address but does not protect
it: anyone who learns the IP can still connect to it, skipping Cloudflare's
TLS, its WAF, and the client identity the rate limiter depends on. Allow only
Cloudflare on ports 80 and 443:

```bash
sudo ufw default deny incoming && sudo ufw allow OpenSSH
for ip in $(curl -s https://www.cloudflare.com/ips-v4; curl -s https://www.cloudflare.com/ips-v6); do
  sudo ufw allow proto tcp from "$ip" to any port 80,443
done
sudo ufw enable
```

Check it from off the server afterwards — `curl http://<your-ip>` should hang
or refuse, while the domain keeps working.

Edit `server_name` and the `/products/` path in `deploy/nginx.conf` if you
deploy somewhere other than `/srv/aurelle`.

### Subsequent deploys

```bash
cd /srv/aurelle && ./deploy/deploy.sh
```

It backs up the database before migrating, builds, restarts, then polls
`/api/health` and fails loudly if the app does not come back.

### Backups

```bash
0 2 * * * cd /srv/aurelle && /usr/bin/npm run db:backup >> /var/log/aurelle-backup.log 2>&1
```

**Back up the images too.** `npm run db:backup` covers the database only;
uploaded product photos live in `public/products/` and are deliberately not in
git. Copy both off the server — a backup that only exists on the machine that
can fail is not a backup:

```bash
rsync -az /srv/aurelle/backups/ /srv/aurelle/public/products/ you@elsewhere:/backups/aurelle/
```

### Health check

`GET /api/health` returns 200 when the app can reach its database, 503 when it
cannot. Point uptime monitoring at it.

## Before you launch

- [ ] Rename the brand in `lib/brand.ts` and the placeholder image
- [ ] Upload real product photos in the admin (Products → a product →
      Upload images) to replace the placeholder
- [ ] Set `NEXT_PUBLIC_SITE_URL` — until then the site is not indexable
- [ ] Set a strong `ADMIN_PASSWORD` and a fresh `SESSION_SECRET`
- [ ] Confirm the support phone and email in `lib/brand.ts`
- [ ] Set the real bKash/Nagad number customers should send money to
- [ ] Decide on a payment gateway (SSLCommerz, bKash Checkout) — both need
      business KYC, so start that early. Manual bKash/Nagad works meanwhile
- [ ] Check delivery pricing in `lib/money.ts` against your courier's rates
- [ ] Add error reporting (Sentry) — the error boundaries currently only
      `console.error`
- [ ] Verify a backup actually restores before you rely on it

## Known gaps

- **Uploads are stored on the server's disk**, in `public/products/`, which is
  what a VPS makes easy. They are excluded from git and must be backed up
  separately (see Backups above). Moving to a platform with a read-only
  filesystem would mean replacing `lib/uploads.ts` with blob storage.
- **Uploaded images are not resized.** A 5 MB phone photo is served at full
  size. If the catalogue grows, add `sharp` to downscale on upload.
- **Rate limiting is per-process and in memory** (`lib/rate-limit.ts`). Correct
  on a single VPS; move to Redis before running multiple instances.
- **The CSP allows inline scripts.** Next's nonce approach requires dynamic
  rendering on every page, which would discard the static prerendering this
  shop is built around. See the reasoning in `next.config.ts`.
