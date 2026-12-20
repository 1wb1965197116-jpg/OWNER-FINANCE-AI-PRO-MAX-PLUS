# Side-by-side AI: work in progress, not deployable

This branch contains only a proposed budget-ledger foundation. It does not yet
implement the AI gateway, side-by-side interface, role preferences, provider
pricing or usage reconciliation, or test-mode enforcement. Existing direct AI
calls still bypass this ledger. Do not deploy this branch or enable paid traffic.

The ledger uses microdollars, serializes reservations across PostgreSQL
transactions, uses the Eastern calendar day and carries unresolved earlier
reservations forward. The calling gateway must compute conservative maxima from
verified current prices for every eligible model/provider/fallback, including
all token and tool costs, then reserve before sending. Unknown pricing or usage
must fail closed. An uncertain or failed provider response must not release a
reservation without verified generation usage. The migration, privileges,
transaction behavior, isolation and rollover need integration tests against a
real PostgreSQL/Neon database before use.

Existing document-review and background-worker paths call OpenAI directly,
including web-search tools; their costs and result formats must be accounted for
or the paths disabled. Gemini talk also calls its provider directly. The existing
outreach flag is not a global test-mode guarantee. No provider keys, spending
limits, database grants or billing settings were modified.
