# OpenRouter comparison: draft, not ready for deployment

This branch adds a separate comparison endpoint and panel. Existing analyze and automation paths are not rerouted. Sign in is required for comparison and preference storage. The default result follows the saved preference where an answer is available; the comparison remains visible. Reservations and usage are tracked for the OpenRouter lane only and reset at UTC midnight. Existing test-mode configuration is unchanged.

## Setup needed for a test environment only
The restricted database app role requires SELECT, INSERT and UPDATE on the two new tables. Apply database/migrations/002_ai_compare.sql with an administrator only to a test database, then explicitly grant those privileges to the restricted app role. Do not apply this migration or configure keys on production as part of this PR. Set OPENROUTER_API_KEY, OPENROUTER_MODEL, OPENROUTER_REQUEST_CAP_USD, OPENROUTER_DAILY_CAP_USD in an isolated test environment. The router lane is deliberately disabled in the actual endpoint pending proof of the spending ceiling. Mock unit tests inject an experimental override that the endpoint never supplies. Missing configuration also disables the router lane. No settings or account changes were made.

## Safety limitations, do not deploy
The token upper bound is based on UTF-8 bytes plus a fixed message-framing allowance; it has NOT been validated against each OpenRouter model's actual tokenizer and provider-side chat templating. Model catalog prices may not prove the selected endpoint's full billable cost or all fees; catalog data and max_price behavior need validation for each allowed model and provider. The application must not claim this is a proven hard spending cap until those bounds are proven. Provider-side price changes, model routing and token counting also need verification. This branch is a draft and should not be merged or deployed until those issues are resolved.

Compare uses actual response usage.cost when present and holds the entire reservation when it is unknown, a request times out, or settlement fails. A cost above the configured request ceiling is recorded and flagged, but cannot be undone. Usage by other applications or keys is outside this counter.

## Tests and verification
`npm test`: 317 passed, one skipped. Tests cover two answers, missing OpenRouter, preference application, OpenRouter-only daily cap refusal, and exact analyze handler equality with main. Tests use mocked providers and a mock database. No migration, privilege, row-level security, concurrency, UI, or provider integration was tested against a real database, browser, or live provider. No real paid provider request was made. The test-mode settings were not changed, but no end-to-end test of test mode was run.
