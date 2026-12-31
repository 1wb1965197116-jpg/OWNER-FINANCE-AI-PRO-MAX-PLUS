# OWNER FINANCE AI PRO MAX PLUS

A nationwide real-estate investment workspace for analyzing cash purchases and creative-finance opportunities, tracking deals, preparing non-binding offer discussion drafts, and optionally using an AI assistant.

## Current build (1.0)

- Nationwide property deal workspace
- Personal and LLC investment profiles
- Cash purchase, seller financing, subject-to, lease-option and hybrid strategy labels
- Deal calculator for loan payment, estimated cash required, rent spread, equity spread and rent/payment ratio
- Deal pipeline with editable stages
- Non-binding offer discussion draft generator
- Explicit user approval flag for offer drafts; nothing is transmitted
- JSON export and local workspace deletion
- Optional server-side AI analysis endpoint; API key is never placed in browser code
- Human approval boundary: no automatic offers, contract signatures, seller contact, payments or money movement

## Run locally

Requires Node.js 20 or newer.

```bash
npm start
```

Open http://localhost:3000

No third-party package installation is required.

## Enable AI

1. Create an API key with your AI provider.
2. Set `OPENAI_API_KEY` in the server environment (never in app.js or a public file).
3. Optionally set `OPENAI_MODEL` to a model available to your API account.
4. Restart/redeploy the app. The Settings and AI Assistant screens show whether the server detects a key.

For Render: create a **Web Service** from this GitHub repository, choose the Node runtime, use build command `npm install` (or leave blank; there are no dependencies), start command `npm start`, then add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` under Environment. Do not commit a real key.

## Connect live property listings (RentCast)\n\n1. Create a RentCast API account and obtain an API key from its API dashboard. The provider currently documents 50 free developer requests per month; paid plans and overage fees may apply.\n2. In Render, open the service Environment settings and add `RENTCAST_API_KEY` with your key. Do not put the key in GitHub, the browser, or this chat.\n3. Save the environment change and allow Render to redeploy.\n4. In Acquisition Search, enter a ZIP code, a two-letter state abbreviation (such as NJ), or `City, ST`, set an optional price range, and tap **Search live property listings**.\n\nThe app requests up to 20 active sale listings per search. RentCast documents nationwide residential listing coverage, but listing coverage is not a guarantee that every property is present or current. This integration does not verify seller financing, title, liens, condition, ownership authority, taxes or rent.\n\n## Data and privacy

Deal records are currently stored in browser localStorage on the device/browser where they are entered. They do not automatically sync between devices, and clearing browser data can erase them. Export regular backups. This is not a secure financial vault or multi-user database. Do not enter bank credentials, Social Security numbers, full account numbers, or highly sensitive personal data.

## Important limitations

This is a working first application foundation, not a nationwide MLS, title, public-record, comps, rent, lender, payment, e-signature or closing integration. The app does not independently verify property facts, market values, title, liens, taxes, zoning, insurance, seller authority, lender consent, or legal compliance. Estimates depend on user-entered data and are not appraisals, underwriting, tax advice, legal advice, or investment advice.

Creative-finance transactions are state- and fact-specific. Subject-to and seller-financing arrangements may raise due-on-sale, loan-consent, insurance, title, servicing, disclosure, licensing, usury, foreclosure, consumer-protection and tax issues. Have a qualified local real-estate attorney and relevant professionals review each transaction.

## Project roadmap

1. Secure account login, PostgreSQL database, encrypted records and role-based permissions.
2. Property data, public records, comps and rental data providers with source/date tracking.
3. State-by-state compliance and attorney-reviewed document templates.
4. Lead sourcing, CRM, task automation and email/SMS integrations.
5. Offer approval workflow, e-sign provider and audit logs (no action without explicit authorization).
6. LLC/entity records, bookkeeping exports, lender and servicing integrations.
7. Multi-user team dashboard, notifications, backups and monitoring.

Every external action involving offers, contracts or money must remain behind an explicit user approval step.

## Account API foundation (not activated)
The server now includes a first-owner bootstrap, login, logout and session-inspection API. It is intentionally unavailable until `DATABASE_URL` is configured and migration 001 is applied. The first owner is created only with a one-time bootstrap secret; public registration is disabled. Passwords use Node scrypt, session cookies are HttpOnly/Secure in production/SameSite=Strict, and only session-token hashes are stored.

Do not set the database connection or bootstrap secret until the database has been approved and provisioned. When that stage is authorized:
- Set `DATABASE_URL` to the Render internal connection string.
- Set `OWNER_BOOTSTRAP_TOKEN` to a random secret of at least 32 characters, use it once to create the owner, then remove the variable immediately.
- Apply `database/migrations/001_secure_workspace.sql` before attempting login.
- Use a dedicated application database role without table ownership or BYPASSRLS privileges.

The account API is a security foundation only. Workspace cloud sync, account recovery, multi-factor authentication, and production end-to-end security testing are not yet implemented. Existing browser-local data remains separate and unchanged.

## Encrypted cloud workspace sync
Authenticated sync endpoints are available at `/api/workspace/sync` (GET restore, POST upload) and `/api/workspace/record/:key` (DELETE). They require a valid owner session, the database migration, and `WORKSPACE_ENCRYPTION_KEY` containing a base64-encoded 32-byte random key. The server encrypts each workspace value with AES-256-GCM before writing PostgreSQL; nonce, authentication tag and ciphertext are stored separately. RLS scopes all record operations to the authenticated user. Browser upload and restore are explicit user actions; no background sync runs. Restore overwrites matching local app keys only after two confirmation prompts. Create an encrypted browser backup before restoring.

Never commit the encryption key. Store it only as a private Render environment variable and keep a protected offline copy for disaster recovery. Losing or changing it without a planned key rotation makes encrypted cloud records unreadable. Key rotation is not yet implemented. This sync path has not been tested against a provisioned database because no database has been created or paid for.


## Multi-agent acquisition and disposition workspace

The Multi-Agent AI Team view adds five role-based analyses using the existing server-side AI endpoint:

1. Acquisition Intelligence — prioritizes saved opportunities and seller follow-up gaps.
2. Property Underwriting — reviews entered property numbers and missing diligence.
3. Buyer Discovery — identifies gaps in market and buyer-category coverage.
4. Buyer Matching — scores saved buyer profiles against saved properties using recorded criteria.
5. Disposition Strategy — compares cautious cash/wholesale and owner-finance pathways and flags review needs.

### Selected operating settings

- Buyer markets: nationwide (all 50 states).
- Buyer types: cash buyers, financed investors, landlords, builders and developers.
- Deal types: wholesale/assignment opportunities and owner-financing opportunities.
- Outreach: qualified buyers only, requiring active status, documented opt-in and owner review.

### Buyer research and profiles

- Public buyer discovery uses the existing `/api/research/search` endpoint and therefore requires `FIRECRAWL_API_KEY`.
- AI role analyses use the existing `/api/ai/analyze` endpoint and therefore require `OPENAI_API_KEY`.
- Five separate role prompts are sent through the configured `OPENAI_MODEL`. These are specialized agent roles, not five separately hosted model providers.
- Public search results are unverified research leads. Users must verify company identity, contact details, buying activity, market criteria, proof of funds and lawful contact permission.
- Buyer profiles, operating settings and outreach drafts are stored in browser local storage under the `ofpmplus_` prefix. They are included in the app's encrypted backup/export selection. Use Settings → Encrypted workspace backup or the authenticated cloud upload/restore controls to transfer them between devices.

### Outreach and safety boundary

- Matching scores are screening aids, not proof of funds, buyer qualification, a commitment to purchase, or a binding offer.
- The app can prepare buyer outreach drafts, but this release does not send email, SMS, calls, offers or contracts. A messaging provider integration and explicit owner approval workflow are required before sending is enabled.
- Buyers marked Do not contact, No permission or Opted out are blocked from draft preparation. A buyer marked Active with documented opt-in may receive a draft for owner review; no message is sent automatically.
- Verify applicable state and federal privacy, marketing, real-estate licensing, wholesaling, assignment, disclosure and brokerage requirements before any transaction or outreach.


## Cash Buyer & Flipper Intelligence AI (sixth specialist)

The `Cash Buyer & Flipper AI` workspace is loaded from `cash-flipper-intel.js`. It uses the existing server-side Firecrawl public research endpoint and OpenAI analysis endpoint to:
- Search for recent deed transfers and reported cash purchases in a selected market and look-back window.
- Find public evidence of repeat investor purchases, renovations and resales.
- Discover local investor-friendly agents, brokers, title/settlement professionals and REIA networks for permission-based networking.
- Preserve source URLs and retrieval timestamps, then classify findings as public-record leads, listing/marketing signals, professional/network contacts or irrelevant.
- Save buyer verification reviews locally, separately from the buyer profile list.

### Critical verification rule

A search result is never automatically a qualified buyer. A deed record is a lead until the buyer/entity, arm's-length transaction, closing date and purchase details are independently checked. Do not infer an all-cash purchase solely because no mortgage appears in the data. A past cash closing does not prove current liquidity. Funding readiness requires deal-specific funding confirmation through a trusted closing professional or financial institution, plus a recently confirmed closing history and a verified ability to meet the buyer's stated closing timeline. Reconfirm before contract.

### Data provider limitations

This release uses Firecrawl public web search plus AI review. It does not yet have direct ATTOM, BatchData, county recorder, MLS or listing-platform API integrations. Those require separate provider access, licensing and credentials. County recording coverage and delays vary; a recorded deed is not always an arm's-length sale or the latest closing. Never scrape login-only MLS systems, bypass access controls or bulk-message contacts.

The new verification-review list is browser-local under `ofpmplus_cash_flipper_intel_v1`. Export/backup inclusion must be verified separately; this release does not claim that the new list is included in encrypted cloud backup.

### iSpeedToLead intake via Zapier


The existing receiver accepts a POST to `/api/integrations/ispeedtolead` using JSON and the `x-ofpm-webhook-secret` header. Configure `ISPEEDTOLEAD_WEBHOOK_SECRET` privately in the deployed service to a value of at least 40 characters; the Zap must send the same value in that header. Do not place secrets in source code, URLs, or chat. The iSpeedToLead payload can use `first_name`, `last_name`, `phone`, `email`, `address`, `asking_price`, `goal`, `sell_fast`, `summary`, and `id`. First and last name are joined when a full-name alias is absent; `goal` maps to seller situation (motivation), `sell_fast` to timeline, `summary` is appended to notes with a label, and `id` is stored as the external source record ID. Existing aliases remain supported: `sellerName`/`name`/`contactName`/`fullName`, `propertyAddress`/`streetAddress`, `phoneNumber`/`mobile`/`telephone`, `emailAddress`, `askingPrice`/`price`/`listPrice`, `estimatedValue`/`arv`/`marketValue`, `motivation`/`reason`/`sellerSituation`, `timeline`/`sellTimeframe`, `sellerFinancing`/`financing`/`terms`, `contactPermission`/`consent`/`optIn`/`marketingConsent`, `notes`/`description`/`comments`, and `leadId`/`recordId`/`externalId`/`sourceId`. Key matching ignores case and punctuation, and root, `data`, and `lead` objects are flattened in that order. Existing name, motivation, timeline and source ID aliases take precedence over the new fallback fields. A nonblank asking price takes precedence over price or list price; if absent, the existing price aliases are used. Existing notes precede the summary, and their combined text is capped at 2,000 characters, so a long note can truncate or omit the summary. At least an address, phone, or email is required. The endpoint rejects unauthenticated requests, deduplicates, and stores incoming leads in the encrypted shared Seller CRM; the signed-in app imports new records into its local queue. A successful response reports whether the lead was imported or identified as a duplicate. Deployment, secret setup and activation of the Zap require owner review. Do not use production test records unless an authorized cleanup method is available.
## Seller outreach (dormant by default)

The optional Twilio adapter supports manually initiated outbound SMS and scripted text-to-speech voice calls, not a two-way call. Nothing is sent or queued while disabled or incomplete. Configure privately, never commit secrets: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (SMS and voice capable E.164 number), and `OUTREACH_ENABLED=true`. Any other switch value disables both. Do not enable until the account, number, messaging registration, legal and operational requirements are ready. Configuration alone is not proof provider credentials or registration work. Secure signed-in encrypted cloud storage and a synced matching seller lead are also required. The owner saves a recipient time zone, channel-specific documented consent and opt-out status before sending. US phone numbers only; unknown opt-out is blocked. Suppression is stored by seller and phone; no automatic retries. The encrypted attempt is saved before calling Twilio, so an uncertain result requires checking Twilio before any retry. The history shows attempts, content, number, time and provider acceptance, not confirmed delivery.

The internal DNC list is not a national DNC registry lookup. Inbound STOP replies are not automatically processed by this app. Monitor Twilio inbound messages and add every opt-out immediately; Twilio's own opt-out handling is not a substitute for a complete compliance process. Compliance depends on the actual consent, prerecorded-call restrictions, applicable federal and state rules, and DNC checks. Get qualified advice before enabling. This tool is not a compliance guarantee. The quiet window allows 8 AM through before 8 PM in the manually verified recipient time zone, not necessarily all applicable restrictions. Scripted calls use prerecorded/synthetic speech, not an agent conversation; restrictions may be stricter.

Twilio US published prices checked December 2026: outbound SMS $0.0083 per segment plus carrier fees; outbound local voice $0.014/minute; number rental is extra and varies by number. US 10DLC brand registration $4.50 for sole proprietor/low-volume or $46 standard, campaign vetting $15, and recurring campaign cost $2/month sole proprietor, $1.50/month low-volume mixed, or $10/month standard. Eligibility, approvals, taxes and additional fees may apply, and prices may change. Sources: https://www.twilio.com/en-us/sms/pricing/us , https://www.twilio.com/en-us/voice/pricing/us , https://support.twilio.com/hc/en-us/articles/1260803965530-Pricing-and-Fees-for-A2P-10DLC-Service . Twilio is the only implemented provider; swapping needs an adapter implementation.


### Call record intake (not a calling service)
No calling provider is connected by this feature. Authorized integrations can POST JSON to `/api/integrations/call-records` with header `x-ofpm-webhook-secret` matching a separately configured `CALL_RECORD_WEBHOOK_SECRET` (at least 40 characters). The payload uses `leadId` (exact cloud Seller CRM ID), `providerCallId` (stable, unique ID for retry deduplication), `transcript`, and optional `occurredAt` (ISO 8601 with offset), `answeredBy`, `durationSeconds`, `offer`, `decision`, and `nextStep`. Match the provider's actual payload using an adapter; this is not a native Retell integration. Encrypted cloud storage and a synced lead are required. Duplicate IDs are ignored; missing or ambiguous leads are rejected. The configured OpenAI service attempts a transcript summary; if unavailable the transcript is retained with summary not generated. Restore cloud workspace to view calls on a device. Manual call records are stored on the device and need cloud sync. Summary should be checked against the transcript. This endpoint does not place calls, send messages, or sign anything.

### Tracked email
Sign in, open Seller leads and use Tracked email to review and explicitly send one message. Configure `RESEND_API_KEY` with a sending key from the Resend account that owns the verified `bnsownerfinance.com` domain, `RESEND_FROM=tracking@bnsownerfinance.com`, and `APP_BASE_URL=https://owner-finance-ai-pro-max-plus.onrender.com` on the Owner Finance Render service. Keep the key private. Configuration alone does not prove the key belongs to the right Resend account or that sending works. The Deal Machine mailbox used for account resets is not automatically a Resend sender or inbox. Password reset keeps its separate `RESET_FROM_EMAIL` setting and is not tracked. Each message uses encrypted cloud workspace storage; tracking requires that secure storage be available. Open and click signals can come from proxies or scanners, not necessarily a person. Plain-text recipients may not load the pixel or follow tracked links. A provider-accepted message is not proof of delivery. When the outcome is unknown, check Resend before retrying. Activity is stored here, not in the separate tracker dashboard.


## 25-strategy exit analysis and Exit Strategy Switcher

The All Exits Comparison screen preserves the original eight investment strategies and four property-specific barn / house scenarios, and adds 17 additional exits for 25 core strategies in total:

1. Wholesale
2. Rent to Own
3. BRRR
4. Fix and Flip
5. Owner Finance
6. Buy and Hold
7. Creative Financing & Subject-To
8. Cash Buyer
9. Novation Agreement
10. Joint Venture (JV)
11. Multifamily Conversion
12. Short-Term / Mid-Term Rental
13. Mortgage Note Sale
14. Cash-Out Refinance
15. Subdivide and Sell
16. Ground Lease
17. Lease with Purchase Option
18. Portfolio Sale
19. Commercial Conversion
20. Auction Exit
21. Master Lease
22. Room-by-Room Rental
23. Section 8 Rental
24. Seller-Financed Land Sale
25. Build-to-Sell

The added calculations are implemented in `exit-strategy-extensions.js`, loaded after `all-exits.js` and before `app.js`. Enter assumptions under each deal's **Enter strategy, land and timing details** section. Blank required assumptions remain unknown. Multifamily conversion, subdivision and commercial conversion are gated by explicit user-entered approval checks; those checks are not legal verification.

The Exit Strategy Switcher ranks eligible entered calculations by one-time cash / sale spread, monthly income, annualized planning estimate, estimated time to cash, or known upfront cash. The investor can save a selected exit and select compatible sequential phases for a planning path. It does not execute transactions, establish feasibility, or add overlapping cash flows.

Conservative, realistic and optimistic sensitivity scenarios are shown side by side. The conservative case reduces sale/rent assumptions and increases costs; the optimistic case applies modest favorable adjustments. These are illustrative sensitivity tests, not appraisals, forecasts or guaranteed results. Monthly cash flow, cash proceeds, note-sale proceeds, refinance proceeds, recovered capital and project profit are different measures and must not be compared as if interchangeable.

New strategy inputs are stored with each deal in the existing browser workspace record. Existing deal data is not migrated or overwritten. The extension adds a Node test file at `tests/exit-strategy-extensions.test.js`.

Important: calculations are only as complete as the entered assumptions. Confirm zoning, permits, title, lender and insurance requirements, tax treatment, state-specific real-estate and consumer-finance rules, and all transaction documents with qualified professionals before acting.
