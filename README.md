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
| `packages/config` | Start-up check that production has every key it needs |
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

Sign in as `dev@formline.local` with the password `formline-dev` (set by the seed; override with `DEV_PASSWORD`), or create an account at `/signup` (the confirmation link lands in the console and the dev outbox).
That seeded account owns a Pro workspace, so Pro themes and customisation can be tried before billing exists.
Without a Resend key, emails (password resets, invites, notifications) are printed in the console and kept in the dev outbox.
Published forms open at `http://forms.localhost:3000/<slug>` (the public forms host) or `http://localhost:3000/f/<slug>`.

## Checks

```bash
pnpm lint && pnpm typecheck
pnpm test        # Vitest: form-core, db (against formline_test), renderer
pnpm test:e2e    # Playwright against a production build on the test database
```

## Production

`Dockerfile` builds two images, `web` and `worker`; `docker-compose.prod.yml` runs them after a one-off `migrate`
step that applies database migrations. Postgres and storage (Cloudflare R2) are separate. In Coolify, create a Docker
Compose resource from this repository with that file and set the variables of `.env.example`; `NEXT_PUBLIC_*` values
must also be available at build time.

- `GET /api/health`: 200 when the app reaches its database, 503 otherwise. Point the uptime monitor here.
- `GET /api/health/live`: 200 while the process answers. Used by the container health check, which ignores the
  database so that visitors still get our error pages during an outage.
- The worker is healthy while it has reached the database in the last 2 minutes.
- Run a single `web` instance: rate limits are kept in memory.
- Put Cloudflare's proxy in front and let the server accept web traffic only from it (a Cloudflare Tunnel, or a firewall
  limited to Cloudflare's addresses). Rate limits read the visitor's address from `cf-connecting-ip` and nothing else:
  without Cloudflare all visitors share one limit, and with the server exposed anyone can write that header.

### Backups

The worker dumps the database every day at 04:00 UTC to the private bucket `STORAGE_BACKUP_BUCKET` and deletes dumps
older than 28 days. Uploaded files are not in the dump; they stay in their own buckets. In the worker container
(`/repo/apps/worker`):

```sh
node --import tsx src/backup-cli.ts run      # back up now
node --import tsx src/backup-cli.ts list
RESTORE_DATABASE_URL=postgresql://… node --import tsx src/backup-cli.ts restore latest
```

Create two R2 API tokens: one limited to the private and public buckets (`STORAGE_ACCESS_KEY_ID`), one limited to the
backup bucket (`STORAGE_BACKUP_ACCESS_KEY_ID`). The app can't tell what a token reaches, so this is up to you. A bucket
lock of 27 days on the backup bucket also stops anyone from deleting recent backups.

Restore into a new, empty database, then point `DATABASE_URL` to it and restart. Pending jobs (emails, webhooks) are not
restored. Accounts and responses deleted after the backup was taken come back: delete them again.

## Webhooks

Each completed response is POSTed as JSON to the form's webhook URL with the header
`Formline-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is HMAC-SHA256 of `"<t>.<raw body>"` with the
webhook's secret. Reject requests whose timestamp is more than 5 minutes old. Failed deliveries are retried after
1 min, 5 min, 30 min, 2 h and 12 h; the history is shown in the form settings.

## AI drafts

"Describe it" and "Tidy up with AI" (New form) ask Claude for a structured draft, convert it to a form document
and validate it like any other form; the result opens in the editor and is never published automatically.
Set `ANTHROPIC_API_KEY` in `.env` to use Claude (model `claude-opus-5-5`, change with `AI_MODEL`). Without it, a
deterministic local stand-in produces drafts so development and tests need no key. Free workspaces get 5 drafts a
month, Pro 50.

## Billing (Paddle)

Pro is sold through Paddle Billing (overlay checkout). The settings page signs the workspace's id for the checkout's
`customData`, and a new subscription counts only with that signature and one of our two prices. The `Subscription`
table, updated only by verified webhooks at `/api/webhooks/paddle`, is the source of truth for the plan.

- Sandbox product and prices are in `.env` (`PADDLE_PRICE_*`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`).
- `PADDLE_API_KEY` (server) enables the customer portal (card, invoices, cancel) and cancels billing on account deletion.
- Webhooks need a public URL: expose the dev server (e.g. a Cloudflare Tunnel or ngrok), create a notification
  destination in Paddle pointing at `<public URL>/api/webhooks/paddle` for the `subscription.*` events, and put its
  secret in `PADDLE_WEBHOOK_SECRET`.
- Before changing a `PADDLE_PRICE_*`: subscribers keep Pro on the price they joined with. To move them to a new price,
  deploy the new ID first and then change their subscriptions in Paddle.
