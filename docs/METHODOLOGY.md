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

## Matching methodology

- Founder ranking uses a deterministic six-dimension score: college (10%), skills (25%), domain (20%), city (10%), interests (20%), and stage fit (15%). There is no LLM-based scoring.
- Available dimensions are weighted and normalized, then the score is adjusted by the square root of the available weight coverage. This makes sparse records less likely to appear as high-confidence matches; the directory shows coverage and marks missing dimensions.
- Text similarity uses normalized token overlap from user Fact rows and source-provided founder/startup fields. Reasons use only shared terms or explicit preference matches; unavailable evidence is not fabricated.
- Sector, stage, and city preferences are session-local query parameters that influence rank when the corresponding startup metadata exists. They are not persisted to the profile in this step.
- The source CSV has no reliable sector, city, founder bio, or funding stage. YC batch is displayed as batch and is not treated as funding stage.
