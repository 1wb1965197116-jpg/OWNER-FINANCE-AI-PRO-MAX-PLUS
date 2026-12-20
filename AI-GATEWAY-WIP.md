# Side-by-side AI: work in progress, not deployable

This branch contains a proposed budget-ledger foundation and an isolated,
mock-tested orchestration core. It does not wire the gateway into the app or
provide real provider adapters, persistent preferences, a side-by-side UI,
provider pricing and usage reconciliation, or test-mode enforcement. Existing
direct AI calls still bypass this ledger. Do not deploy or enable paid traffic.

The ledger uses microdollars and is intended to serialize reservations across
PostgreSQL transactions, use the Eastern calendar day and carry unresolved
reservations forward. The calling gateway must compute conservative maxima from
verified current prices for every eligible model/provider/fallback, including
all token and tool costs, then reserve before sending. Unknown pricing or usage
must fail closed. An uncertain or failed provider response must not release a
reservation without verified generation usage.

The migration was applied to isolated PostgreSQL 15 and checked manually for
concurrent admission, unresolved carryover, repeated settlement and per-role
limits. It has not been tested against Neon. Privileges, full integration,
exact daylight-saving rollover and overrun handling still need testing.

Existing document-review and background-worker paths call OpenAI directly,
including web-search tools; their costs and result formats must be accounted for
or the paths disabled. Gemini talk also calls its provider directly. The existing
outreach flag is not a global test-mode guarantee. No provider keys, spending
limits, database grants or billing settings were modified.

Additional experimental text-only provider adapters and a budget client were
added after this note was written. They are not wired into the app and do not
constitute production-ready accounting. The OpenRouter adapter currently
estimates ceiling token charges instead of reconciling actual generation costs,
and it does not cover every provider fee. Gemini thinking-token usage and model
aliases also require handling. Do not activate any adapter until these gaps are
resolved. Document-image and web-search requests remain unsupported.

## Current draft wiring: NOT DEPLOYABLE
Server and worker call sites now route through the gateway and a draft comparison
UI has been added. Runtime pricing is empty: all AI lanes fail closed and existing
AI functionality therefore does not work. Safe pricing configuration, reliable
reconciliation, and secure ledger privileges are not ready. The outreach sender
blocks SMS and voice by default, but AI-triggered email and other outbound paths
have not been audited end to end. UI and server wiring need end-to-end tests and
review. Document metadata may still name the configured rather than actual model.
Test DST rollover and actual-cost overrun lockout before production. No production
migration, billing changes, deployment or live provider requests were performed.
