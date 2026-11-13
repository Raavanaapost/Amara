# Amara on Netlify

A way to put Amara online without AWS, for previews. The same code runs; this
folder only packages it for Netlify.

| Part | On Netlify |
| --- | --- |
| Website | Next.js, through Netlify's Next.js adapter (pinned in `netlify.toml`) |
| API | The `amara-api` function, answering at `<base path>/api/*`. The API and its packages are bundled into `api/server.mjs`, because Netlify's functions run on AWS Lambda, which turns off two Node features that Nest 12 relies on when loaded from `node_modules` (`require()` of ES modules and module syntax detection) |
| Daily reminders | The `amara-reminders` scheduled function, 02:00 UTC |
| Database | Netlify Database (Postgres with PostGIS). The tables and the starting data are migrations in `netlify/database/migrations`, applied on deploy |
| Photos | Netlify Blobs, store `amara-media`. Browsers send photos through the API in parts of 3 MB, because a function takes at most about 4.5 MB per request |
| Preview password | The `site-password` edge function, while `SITE_PASSWORD` is set |

## Package

```sh
node deploy/netlify/package.mjs --url https://raavanaa.org/temp/amara
```

`--url` is the public address. Its path (`/temp/amara`) is where the site is
served, so it can sit inside another site; use the bare domain when Amara has
its own. Search engines are asked not to index the site unless you add
`--index`. The script builds the thithi package and the API, then writes
`.netlify-site/` (not in git): the website, the bundled API, the functions, the
migrations and one `package.json` with a lock file.

To try the bundled API the way Lambda runs it, turn the same features off
locally: `NODE_OPTIONS="--no-experimental-require-module --no-experimental-detect-module"`.

## Deploy

1. Create a Netlify project in the same team as any site that will pass a path on to it.
2. In the project's environment variables (scope: Functions, or all), set:
   - `JWT_SECRET`: `openssl rand -base64 48`
   - `ENCRYPTION_KEY`: `openssl rand -base64 32`
   - optionally `SITE_PASSWORD`, `ADMIN_EMAILS`, and the email and payment settings from `apps/api/.env.example`.
   Changes take effect on the next deploy.
3. Deploy `.netlify-site/` with a build: `netlify deploy --build --prod` from inside it, or the Netlify MCP deploy.
   The first deploy creates the database and applies the migrations before the site is published; if a migration fails, nothing is published.

## Serving it under another site

In the other site's `_redirects` (both sites in the same Netlify team):

```
/temp/amara    https://AMARA-PROJECT.netlify.app/temp/amara          200!
/temp/amara/*  https://AMARA-PROJECT.netlify.app/temp/amara/:splat   200!
```

If the other site asks for a password (like Raavanaa's `preview-lock`), set
the same value as `SITE_PASSWORD` on the Amara project: the browser sends the
password it was asked for with every request, so both sites accept it, and the
project's own `netlify.app` address stays private too.

## Starting data

`seed/` holds the starting data, made once by `export-seed.mjs` from a database
seeded with `pnpm db:seed --demo`:

- places: towns and cities from GeoNames (CC BY 4.0) and Amara's own list of Tamil places
- temples and poojas: placeholders until confirmed with each temple
- sample memorials, all fictional and marked as samples, with the family sign-in `family@example.com` / `amara-family-demo` and the staff account `admin@example.com`, whose password was set with `DEMO_ADMIN_PASSWORD` when the data was made

## Changing it later

- Code: change the source, package again and deploy.
- Tables: `pnpm --filter @amara/api db:generate` writes a Drizzle migration; the packager names it by when it was made, so it runs after the existing ones.
- Data: write a new migration, for example one that deletes the rows where `is_sample` is true when the samples should go.
- Never edit or remove a migration a deploy has applied: Netlify refuses the next deploy. That includes the files in `seed/`.
