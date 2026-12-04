# Formline

Form builder: beautiful forms by default, unlimited responses on every plan.
Product spec: `docs/spec/`. Design handoff: `docs/formline-handoff/`.

## Layout

| Path | What |
| --- | --- |
| `apps/web` | Next.js app: signed-in app, public form pages (`/f/<slug>` or the public forms host), API |
| `packages/form-core` | Form schema (Zod), logic engine, answer validation, recall, themes, respondent locales |
| `packages/renderer` | React form renderer (conversational and classic), shared by the public page and previews |
| `packages/db` | Prisma schema, migrations, seed and the workspace-isolation client extension |
| `packages/email` | React Email templates; sends with Resend, or writes to a local outbox without a key |
| `packages/storage` | S3-compatible storage (Cloudflare R2 in production, MinIO locally) |
| `packages/jobs` | pg-boss queues, webhook signing and delivery checks |
| `apps/worker` | Queue consumer: notifications, respondent copies, webhooks, scheduled closing, trash purge |

## Getting started

Requires Node 24+, pnpm 10 and Docker.

```bash
cp .env.example .env          # then fill BETTER_AUTH_SECRET and RESPONSE_SECRET (openssl rand -base64 32)
docker compose up -d          # Postgres 17 (localhost:5436) and MinIO (localhost:9100, console :9101)
pnpm install
pnpm db:migrate               # apply migrations
pnpm db:seed                  # dev user dev@formline.local + three published sample forms
pnpm dev                      # web app on http://localhost:3000 + the worker
```

Sign in with any email: the magic link is printed in the dev server console (no email service needed).
`dev@formline.local` (from the seed) owns a Pro workspace, so Pro themes and customisation can be tried before billing exists.
Published forms open at `http://forms.localhost:3000/<slug>` (the public forms host) or `http://localhost:3000/f/<slug>`.

## Checks

```bash
pnpm lint && pnpm typecheck
pnpm test        # Vitest: form-core, db (against formline_test), renderer
pnpm test:e2e    # Playwright against a production build on the test database
```

## Webhooks

Each completed response is POSTed as JSON to the form's webhook URL with the header
`Formline-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is HMAC-SHA256 of `"<t>.<raw body>"` with the
webhook's secret. Reject requests whose timestamp is more than 5 minutes old. Failed deliveries are retried after
1 min, 5 min, 30 min, 2 h and 12 h; the history is shown in the form settings.
