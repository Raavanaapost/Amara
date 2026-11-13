---
name: amara-audit
description: Use when asked to audit, review, evaluate or suggest improvements for the Amara memorial portal codebase. Produces a ranked findings report in AUDIT.md without changing app code.
---

# Amara code audit

## What Amara is

Amara ("Where memories are archived") is a memorial site and heritage archive for Tamil families, English first with Tamil names alongside. Families make a memorial page, Amara works out the yearly thivasam from the thithi of passing, emails reminders, lets families book poojas at any temple, and sells a one-time "100-year archive". It is an early first release (MVP) with a password-protected preview on Netlify. No real families use it yet.

## Layout

pnpm monorepo, Node 22.12+, pnpm 10, TypeScript.

- `packages/thithi`: thithi / thivasam / Amavasai engine (astronomy-engine, Lahiri ayanamsa calibrated to Drik Panchang). 29 tests.
- `apps/api`: NestJS 12, Drizzle ORM, PostgreSQL 16 + PostGIS 3 (also pg_trgm, fuzzystrmatch). Modules: auth, memorials, tributes, media, map, places, remembrance, reminders, poojas, payments, archive, admin, mail. 24 unit tests, plus `pnpm smoke` (98 end-to-end checks against a running API with demo data).
- `apps/web`: Next.js 16 (App Router), MapLibre. Read `apps/web/AGENTS.md` first: this Next.js version differs from your training data; check `node_modules/next/dist/docs/` before judging Next.js usage.
- `deploy/netlify`: packaging for the Netlify preview (functions bundled with esbuild, an edge function for a site password).

Known deliberate decisions (judge them, but do not report them as "missing" without a reason):
- Built-in email + password auth (argon2id, signed session cookie, CSRF guard) instead of Clerk, so it runs without third-party keys.
- No Redis/BullMQ yet: reminders run from a daily cron inside the API, meant to be idempotent per subscription and date.
- Stripe Checkout when keys are set, otherwise a demo checkout that takes no money. Razorpay not built.
- Default thivasam rule: Tamil solar month, thithi at aparahna, second occurrence when a thithi repeats in the month; families can choose other rules.
- Placeholders before launch: temple list, prices, staff pooja arranging, SMTP (emails are shown on the staff page), sample memorials flagged `is_sample`.
- Planned production: AWS (ECS, S3 + Glacier Deep Archive, SES). Currently Netlify preview only.

## How to work

1. Read `README.md`, `deploy/netlify/README.md`, `apps/web/AGENTS.md`, then the code.
2. If you can, set up and run the checks: `pnpm install`, `pnpm typecheck`, `pnpm test`. If Docker or PostGIS is available, also `docker compose up -d`, copy the two `.env.example` files, `pnpm db:migrate`, `pnpm db:seed --demo`, `pnpm dev`, `pnpm smoke`. Say in the report which checks you ran and their results; if you could not run something, say why.
3. Do not edit application code during the audit. Write only `AUDIT.md` at the repo root (and scratch files outside the repo). Fixes come later, one at a time, when asked.
4. Never use or print real secrets. The dev defaults in `apps/api/src/config/env.ts` are known dev values; report the risk if production could start with them, but do not invent or request real keys. Do not send requests to the live preview (raavanaa.org/temp/amara) or deploy anything.
5. Every finding needs evidence: file path and line, and what you ran or read. Mark anything you could not confirm as "unverified".

## What to check, in priority order

1. **Security and access control**: auth (argon2 params, session cookie flags, expiry, logout, CSRF), who can edit or see each memorial (public vs unlisted, family vs staff vs visitor), staff role via `ADMIN_EMAILS`, IDOR on every `:id` route, input validation (zod schemas), uploads (type/size checks, path traversal, EXIF/GPS stripping, storage drivers local/s3/blobs), rate limiting (sign-in, tributes, reports), XSS in stories and tribute messages, SQL built by hand around PostGIS, production refusing to start with dev secrets.
2. **Privacy**: cause of death (consent, encryption with `ENCRYPTION_KEY`, key rotation risk), personal data of living relatives, unsubscribe and one-click unsubscribe headers, data export and deletion, what is logged, audit log, sitemap/robots not leaking unlisted memorials.
3. **Correctness of the thithi engine**: timezone and place handling, aparahna/sunrise rules, thithi repeated or skipped in a month, adhika (leap) months, Tamil solar month boundaries, Mahalaya/Thai/Aadi Amavasai, deaths near midnight or sunrise, far-future dates (100-year promise). Suggest extra test cases with expected values and the source to check them against (for example Drik Panchang).
4. **Payments and bookings**: Stripe webhook signature checks, idempotency, demo checkout impossible in production, order and booking state transitions, prices handled server-side.
5. **Reminders and email**: cron idempotency, double sends on restart or multiple instances, time zones of subscribers, bounce handling.
6. **The 100-year archive promise**: export format longevity, backups, media durability, successor handover, what happens if the company ends. Suggest concrete technical steps.
7. **Performance and scale**: map clustering queries and PostGIS indexes, the 135k-place search (trigram indexes), N+1 queries, image sizes, Next.js caching and rendering choices, bundle size.
8. **Code quality and tests**: structure, duplication, type safety, error handling, test gaps (most valuable missing tests first), CI that does not exist yet.
9. **Deploy and operations**: Netlify packaging, env vars, logging, health checks, migrations (they need a superuser for extensions), path to AWS.
10. **Product and UX**: accessibility (WCAG 2.2 AA), mobile layout, Tamil text and fonts, clarity for grieving families, SEO for memorial pages.

## Report format (AUDIT.md)

1. **Summary**: 5 to 10 lines. Overall verdict, readiness for real families (yes / not yet, and the blockers), top 5 actions.
2. **Checks run**: commands and results.
3. **Findings table**: ID, severity (Critical / High / Medium / Low / Suggestion), area, title, file:line, effort (S / M / L).
4. **Finding details**, most severe first: what is wrong, evidence, impact in plain words, the fix (a short code sketch is welcome), how to verify the fix.
5. **Thithi test cases to add** with expected values and sources.
6. **Improvement roadmap**: before launch, first 3 months, later.
7. **What is good**: short, so it is kept during fixes.

Write plainly. The owner is not a full-time developer; explain impact in everyday words and keep jargon to the fix sections.
