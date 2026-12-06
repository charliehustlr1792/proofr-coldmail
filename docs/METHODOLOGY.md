# Coldmap methodology

## Product principles

Coldmap prioritizes relevant, respectful introductions over outreach volume. A person reviews every message before anything is sent.

## Architecture and authentication

- The application uses Next.js App Router route handlers, Prisma with PostgreSQL, and a signed `jose` session cookie.
- Sign-in is passwordless: a short-lived, signed email link establishes the session. In local development, the link is returned in the browser so development does not require an email API key; production requires Resend configuration.
- Prisma uses a pooled `DATABASE_URL` for application traffic and a direct `DIRECT_URL` for migrations, following the Neon connection pattern.

## Data sourcing and import

- Founder and startup records are loaded only from the provided CSV in `data/raw/`; Coldmap does not scrape websites or enrich missing details.
- Step 1 validates the CSV headers, records missing-field and invalid-row counts, drops invalid required fields, normalizes safe HTTP(S) links, and deduplicates founders by normalized email (or normalized name plus company when email is missing).
- The seed intentionally caps this source at the first 1,250 valid, deduplicated founder rows. It is additive and idempotent: it skips existing source IDs and does not delete user or outreach data.
- The source contains global YC batch/status details but no reliable city, sector, or founder bio. Those fields remain empty instead of being inferred.
- Seed output and the in-app directory report scanned rows, imported founders/startups, duplicate founder/email rows, invalid data, and missing source fields.
- The Prisma CLI uses `DIRECT_URL` for schema operations when it is present, otherwise `DATABASE_URL`; the application connection continues to use the PostgreSQL adapter in `lib/prisma.ts`.
