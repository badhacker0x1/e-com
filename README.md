# Aurelle — storefront and admin

A beauty and skincare shop for the Bangladesh market: guest checkout, cash on
delivery plus manual bKash/Nagad, and an admin dashboard for orders and
products.

**The brand name is a placeholder.** Change it in `lib/brand.ts` and
`public/products/placeholder.svg`. Those are the only two files that carry it.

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
| `npm run db:migrate` | Apply migrations |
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

### The decision you need to make first

**Hostinger shared hosting cannot run this.** It serves PHP and static files;
Next.js needs a Node process. The reference site gets away with it because it
is a static export. This app has a database, sessions and server routes.

Two realistic options:

| | VPS (recommended) | Vercel |
|---|---|---|
| Cost | ~$5–7/month | Free tier likely enough at first |
| Database | SQLite file works as-is | **Filesystem is read-only** — must move to Turso or Neon |
| Product images | Write to `public/` | Needs blob storage |
| Ops | You manage Node, nginx, TLS, backups | Nothing to manage |
| Best when | You want one cheap box and no migration | You want zero ops and will migrate the database |

**The recommendation is a VPS** — Hostinger's own VPS tier, DigitalOcean or
Vultr all work. The app was built around a SQLite file and local images, so a
VPS needs no architectural change, and running costs stay flat and predictable.
Choose Vercel instead if you would rather never touch a server, and accept
moving the database to Turso and images to blob storage first.

### VPS deployment

```bash
# on the server, as a non-root user
git clone <your-repo> /srv/aurelle && cd /srv/aurelle
npm ci
cp .env.example .env            # fill in, with NEXT_PUBLIC_SITE_URL set
npm run db:migrate
npm run db:seed                 # first time only
npm run build
```

Run it under a process manager so it restarts on boot and on crash:

```bash
pm2 start npm --name aurelle -- start
pm2 save && pm2 startup
```

Put nginx in front for TLS, proxying to `http://127.0.0.1:3000`, and issue a
certificate with `certbot --nginx -d yourdomain.com`.

Schedule backups:

```bash
0 2 * * * cd /srv/aurelle && /usr/bin/npm run db:backup >> /var/log/aurelle-backup.log 2>&1
```

`backups/` is gitignored — copy it off the server regularly. A backup that
lives only on the machine that can fail is not a backup.

## Before you launch

- [ ] Rename the brand in `lib/brand.ts` and the placeholder image
- [ ] Replace `public/products/placeholder.svg` with real product photos and
      set each product's image paths in the admin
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

- **Image upload is not built.** It depends on the hosting choice: a VPS can
  write to `public/`, Vercel cannot and needs blob storage. The admin form
  accepts image paths meanwhile.
- **Rate limiting is per-process and in memory** (`lib/rate-limit.ts`). Correct
  on a single VPS; move to Redis before running multiple instances.
- **The CSP allows inline scripts.** Next's nonce approach requires dynamic
  rendering on every page, which would discard the static prerendering this
  shop is built around. See the reasoning in `next.config.ts`.
