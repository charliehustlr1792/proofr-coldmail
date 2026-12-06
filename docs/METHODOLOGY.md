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

## Email generation and Truth Guard

- Email generation tries Groq (`llama-3.3-70b-versatile`), then Hugging Face Inference (`Qwen/Qwen2.5-7B-Instruct`), then a deterministic source-bound template. Each configured provider gets one retry and a 12-second request timeout; generation works without AI keys.
- The generator receives only profile fields, explicit user facts, and source-provided founder/startup facts. It returns three subject variants and sentence-level citations; unknown source IDs are removed and unmapped personalized lines are marked for review.
- Personalized claims and selected subject lines require the user to confirm they checked the cited source. Editing a line clears its confirmation. The Truth Guard provides traceability and a review prompt, not automated fact verification.
- The email linter reports word count, common spam terms, generic phrases, presence of a clear ask, and the share of personalized lines with valid source mappings. Its heuristics are advisory.
- Test-send has no recipient field. The server verifies the draft belongs to the authenticated user and sends only to that user's email, ignoring client-supplied recipient values.
- Drafts retain selected subject, three subject variants, sentence claims, source IDs, confirmation state, and tone. This adds nullable source-map columns for compatibility with any drafts created before this step.

## Outreach tracking and contact confidence

- Generating a draft creates or updates an open outreach record; a new record can be started after an earlier one is closed. Status changes and notes are explicit user actions; marking a conversation `SENT` is a manual record of an action outside Coldmap, not an email send.
- Marking a conversation sent suggests a follow-up date five days later. The user can change it, mark a reply, close the conversation, and generate/edit a follow-up draft.
- Follow-up drafts are stored on the outreach record and remain drafts; no founder recipient is used by a send endpoint.
- Email pattern suggestions use only the founder name and the company website domain from the source CSV. Existing source emails are shown with a mailbox-unverified label. MX checks indicate only domain mail routing, not that any guessed mailbox exists.
- Pattern guesses are low-confidence and are not written back to founder records. SMTP probing and automatic delivery are not performed.

## Privacy and safety operations

- The global command palette navigates among app pages; keyboard shortcuts in the email editor change subjects, move between claim lines, and save. These actions do not send email.
- Loading, retryable error, and not-found states are provided without masking server errors as successful results. Reduced-motion preferences are respected.
- The seed creates a synthetic `demo@coldmap.local` profile and facts idempotently. It does not create credentials or bypass passwordless sign-in; local development exposes a short-lived sign-in URL, while production requires configured email delivery.
- User profile, facts, drafts, and outreach are scoped to the signed-in user in server-side queries. Database changes are deliberately applied manually by the operator.

## Cost per 1,000 founders

- Founder ranking is deterministic and does not call an LLM. At zero API keys, generating 1,000 drafts uses the template fallback and has no model-token charge.
- For a rough model-cost illustration only, assume one 1,000-input-token / 250-output-token email-generation request per founder. Using indicative Groq Llama 3.3 70B rates of $0.59 per million input tokens and $0.79 per million output tokens gives about $0.79 per 1,000 generated drafts: `(1,000 × 1,000 × $0.59 + 1,000 × 250 × $0.79) / 1,000,000`. Actual prompts, retries, provider price changes, rate limits, fallback usage, taxes, and hosting are excluded; check the [Groq pricing page](https://groq.com/pricing/) before budgeting.
- Hugging Face fallback pricing depends on the selected inference provider and model; it is not included in that primary-provider estimate. See [Hugging Face Inference Providers pricing](https://huggingface.co/docs/inference-providers/pricing).
- Neon, Vercel, DNS, storage, and monitoring costs depend on current usage and plan limits, so they are excluded rather than presented as a fixed per-founder cost. Test-send email is optional and restricted to the signed-in user's own address; this estimate does not budget sending cold email to founders.

## Scale plan

- Keep the source CSV as the auditable input and continue validating it before import. At larger sizes, process in bounded batches and report rejected rows without silently enriching them.
- Add database indexes and query pagination before increasing the seed cap; currently the seed is intentionally limited to 1,250 founders and the matches view loads the available founder set for deterministic ranking.
- Measure provider latency, fallback rates, token usage, and failures before raising generation volume. Preserve the deterministic no-key mode and rate-limit paid calls.
- Introduce background jobs only when import or generation latency warrants them. Keep human review, self-only test-send enforcement, and source traceability as non-negotiable constraints.
