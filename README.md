# Amara

**Remembered every year, kept for a hundred.**

Amara is a memorial site and heritage archive for Tamil families, wherever they live now. A family makes a page for someone they have lost, with their story, photos and the journey from the village they were born in to where they rest. Amara works out the thivasam from the thithi of passing, reminds the family every year, and lets them book a pooja in that person's name at a temple anywhere. A one-time payment keeps the memorial for a hundred years.

The site is in English first, with Tamil names and dates alongside.

## What this first release does

- **Memorials**: life story, portrait and photos, notices (obituary, funeral, 31st day, thank you), family roots (native place, kula deivam, gothram, birth star). Public or unlisted.
- **World map** on the home page: memorials cluster by area and split into towns and villages as you zoom.
- **Life journey**: each memorial draws the path from birthplace to resting place on a map, with the steps in between.
- **Tributes**: light a lamp, lay a flower, write a message. Messages from visitors who are not signed in wait for the family to publish them. Anything can be reported.
- **Thivasam dates**: the thithi, Tamil month and nakshatram at the time of passing, and the yearly thivasam for the next ten years, with the family's own rule (afternoon or sunrise thithi, first or second when it falls twice, where the rites are kept). The family can confirm each date or enter the date their priest gave. A free calculator at `/thithi` does the same without an account.
- **Days for the ancestors**: Thai, Aadi and Mahalaya Amavasai, worked out for each place.
- **Yearly reminders** by email before the thivasam and the Amavasai days, after the subscriber confirms. Every email has an unsubscribe link and a one-click unsubscribe header.
- **Pooja booking**: archanai, moksha deepam, thivasam, tharpanam and annadhanam at a listed temple, the family's own temple, or one Amara chooses, with the sankalpam details. Staff move each booking through paid, confirmed and done, and attach photos for the family.
- **The 100-year archive** (`/archive`, "Where memories are archived"): Heritage (one memorial) and Family (up to five) plans, one payment, a named successor, and a full download of the memorial at any time.
- **Cause of death** is never asked for. If the family records it, it is private by default, needs their consent, and the note is encrypted.
- **Staff page** (`/admin`): bookings, messages waiting, reports, reminders, sent emails and orders.
- **Place search** over 135,000 towns and cities, with old and Tamil names (Madras finds Chennai, யாழ்ப்பாணம் finds Jaffna), and villages added by families.

## Run it on your computer

You need **Node.js 22.12 or newer**, **pnpm 10** (`corepack enable` gives you the right one), and **PostgreSQL 16 with PostGIS 3**. The easiest way to get the database is Docker:

```bash
docker compose up -d          # PostgreSQL with PostGIS on :5432, and Mailpit on :8025
```

Then:

```bash
pnpm install                  # also builds the thithi engine (packages/thithi)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm db:migrate               # creates the tables
pnpm db:seed --demo           # 135,000 places, temples, poojas, and 18 sample memorials
pnpm dev                      # API on :4000, website on http://localhost:3000
```

`pnpm db:seed` without `--demo` loads only places, temples and poojas, which is what production needs. Running the seed again is safe.

Sign in with the demo accounts the seed creates:

| Account | Email | Password |
| --- | --- | --- |
| A family | family@example.com | amara-family-demo |
| Staff | admin@example.com | amara-admin-demo |

Without Docker, use any PostgreSQL 16 with PostGIS installed. The migration creates the `postgis`, `pg_trgm` and `fuzzystrmatch` extensions, which needs a superuser; if your database user is not one, create those three extensions as a superuser first.

### Checks

```bash
pnpm test        # thithi engine (29) and API unit tests (24)
pnpm typecheck   # all three packages
pnpm smoke       # 98 end-to-end checks against the running API with the demo data
```

The smoke test adds a test memorial, booking and archive, so run it on a development database.

## How it is built

```
apps/web         Next.js 16 (React 19, Tailwind 4, MapLibre). The website.
apps/api         NestJS 12, Drizzle ORM, PostgreSQL with PostGIS. Everything else.
packages/thithi  The thithi, Tamil month, nakshatram and thivasam calculations.
```

- The website calls the API through its own `/api` path (a rewrite to `API_URL`), so the browser only ever talks to one address and the sign-in cookie stays first-party. Changes need an `X-Requested-With` header, which other sites cannot send.
- Accounts are built in: email and password (Argon2), with a signed session cookie.
- Photos are uploaded by the browser straight to storage, then checked and resized to WebP (thumbnail, medium, large). Originals are kept but never served.
- Maps need no tile server: country shapes from Natural Earth are drawn by MapLibre. Set `NEXT_PUBLIC_MAP_STYLE_URL` to use a full basemap (for example MapTiler or Stadia) instead.
- Place names come from GeoNames (through the `all-the-cities` package), plus Amara's own list of Tamil towns and villages with their other spellings in `apps/api/src/db/seed/places-extra.ts`.

### How the thivasam is worked out

`packages/thithi` uses the `astronomy-engine` library to find the positions of the sun and moon (the modern Thirukanitha way). The thithi is the 12° step of the moon away from the sun at the moment of passing; the Tamil month is the sidereal sign the sun is in. Each year, the thivasam is the day in that Tamil month when the same thithi is current in the afternoon (aparahna) at the place where the rites are kept. When the time of passing is not known, midday is used and the family is told.

Many temples and almanacs in Sri Lanka and Tamil Nadu follow the older Vakya panchangam, which can put the thithi a day earlier or later. The site says so wherever a date is shown, and families can confirm or replace each date with the one their priest gives.

## Going live

The pieces for AWS:

| Need | Setting |
| --- | --- |
| Database | Amazon RDS for PostgreSQL 16 with PostGIS; set `DATABASE_URL` and run `pnpm db:migrate` and `pnpm db:seed` |
| Photos | An S3 bucket and a CloudFront distribution for its `public/` folder. Set `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_REGION`, `MEDIA_PUBLIC_URL`. The bucket needs a CORS rule allowing `PUT` from the site's address, because browsers upload to it directly |
| Email | Amazon SES over SMTP: `MAIL_TRANSPORT=smtp`, `SMTP_URL`, `MAIL_FROM` from a verified domain |
| Payments | Stripe: `PAYMENTS_PROVIDER=stripe`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and a webhook to `https://YOUR-SITE/api/payments/stripe/webhook` |
| Secrets | `JWT_SECRET`, `ENCRYPTION_KEY`, `COOKIE_SECURE=true`, `APP_URL`, `ADMIN_EMAILS` (the API refuses to start in production without the secrets) |
| Website | `API_URL` (where the website reaches the API) and `NEXT_PUBLIC_SITE_URL` |

Build with `pnpm build`. Run the API with `node apps/api/dist/main.js` and the website with `pnpm --filter @amara/web start`, for example as two services on ECS or App Runner behind one domain. Run the daily reminders on one API instance only (`REMINDERS_ENABLED=false` on the others).

Every setting is explained in `apps/api/.env.example` and `apps/web/.env.example`.

### A preview on Netlify

`deploy/netlify/` packages the same code for Netlify: the website as Next.js, the API as a function, the tables and starting data as Netlify Database migrations and photos in Netlify Blobs. It can serve the site under a path of another site, such as `raavanaa.org/temp/amara`. The steps are in [deploy/netlify/README.md](deploy/netlify/README.md).

## Before real families use it

These parts are placeholders in this release:

- **Sample memorials are fictional.** They are marked "Sample" on the site, carry a banner, and are kept out of the sitemap and search engines. Load them only with `--demo`.
- **Temples** are listed so families can choose where a pooja is done. Amara has no arrangement with them yet, and the site says it is not affiliated with them. The list is in `apps/api/src/db/seed/temples.ts`.
- **Prices** for poojas and the archive are placeholders, in `apps/api/src/db/seed/packages.ts` and `apps/api/src/archive/archive.service.ts`.
- **Arranging poojas** is done by staff: the site takes the booking and payment, and staff confirm it with the temple and attach the photos on the staff page.
- **Passing a memorial to the successor** is done by staff for now; the successor's name and email are kept with the archive.
- **Payments** run in demo mode until Stripe keys are set: the checkout page says no money is taken.
- **Emails** are kept on the staff page until SMTP is set up.

## Credits

Place names from [GeoNames](https://www.geonames.org/) (CC BY 4.0). Country shapes from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Fonts: Fraunces, Inter and Noto Serif Tamil (SIL Open Font License).
