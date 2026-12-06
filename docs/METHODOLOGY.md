# Coldmap methodology

## Product principles

Coldmap prioritizes relevant, respectful introductions over outreach volume. A person reviews every message before anything is sent.

## Architecture and authentication

- The application uses Next.js App Router route handlers, Prisma with PostgreSQL, and a signed `jose` session cookie.
- Sign-in is passwordless: a short-lived, signed email link establishes the session. In local development, the link is returned in the browser so development does not require an email API key; production requires Resend configuration.
- Prisma uses a pooled `DATABASE_URL` for application traffic and a direct `DIRECT_URL` for migrations, following the Neon connection pattern.
