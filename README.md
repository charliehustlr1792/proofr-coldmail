# Coldmap

Coldmap helps people explore source-backed matches among Indian startup founders, prepare a
personalized email, review every claim, send a test only to their own signed-in address, and track
outreach handled outside the app.

## Requirements

- Node.js 20 or newer
- PostgreSQL (Neon works; use the pooled URL for `DATABASE_URL` and direct URL for `DIRECT_URL`)
- Founder CSV in `data/raw/`

## Local setup

```powershell
npm install
Copy-Item .env.example .env
```

Fill in `DATABASE_URL` and `DIRECT_URL` in `.env`. Keep credentials local; never commit `.env`.
`AUTH_SECRET` is optional for local development, where the app uses its development-only secret.
Production must set a strong private `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, and email delivery
settings for passwordless sign-in.

The Prisma schema is the source of truth. After reviewing schema changes, apply them yourself:

```powershell
npm run db:generate
npx prisma db push
```

`db:push` updates the database, so review the schema and target database before running it. Coldmap
does not run it automatically.

## Import data and create the demo profile

Place the permitted source CSV in `data/raw/`. The importer validates it, reports quality counts,
and seeds up to 1,250 valid, deduplicated founder rows. It also idempotently creates a synthetic
demo user, profile, and facts:

```powershell
npm run data:validate
npm run db:seed
```

Only the supplied CSV is used for founder data; Coldmap does not scrape or enrich records. The
seed prints the demo email as `demo@coldmap.local`. To sign in locally, start the app and request
that address on `/login`; with no Resend credentials in development, the response displays a
short-lived sign-in link. Open that link in the same browser. This is normal passwordless sign-in,
not a demo bypass or shared password. In production, magic links require `RESEND_API_KEY` and
`EMAIL_FROM`.

## Run and verify

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in, and use the command palette with
Ctrl/⌘+K to move among the workspace, founder directory, matches, and tracker. On a founder page,
generate an email, review its source mappings, edit and save it, and optionally test-send it to the
signed-in address. The app has no founder-recipient send flow. In the email review screen,
Ctrl/⌘+S saves, Alt+Left/Right changes subject variant, and Alt+Up/Down moves between claim lines.

Useful checks:

```powershell
npm run typecheck
npm run lint
npm run build
```

## Optional integrations

The app works with no AI or email API keys by using deterministic email templates. Add `GROQ_API_KEY`
for the primary email-generation provider; `HF_TOKEN` enables its fallback. Add `RESEND_API_KEY` and
`EMAIL_FROM` for passwordless email sign-in and test sends to yourself. These keys are optional in
local template mode. Never paste secrets into source files or share them in issues.

## Product safeguards

- Match ranking is deterministic; AI is used only for email writing.
- Email claims and personalized subjects are mapped to source facts and require human review.
- Test sends can only target the authenticated user's own email; the server enforces this.
- Founder contact guesses and MX results are explicitly unverified.
- `docs/METHODOLOGY.md` records sourcing, scoring, privacy, cost assumptions, and scale limits.
