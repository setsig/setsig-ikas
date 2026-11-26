# @setsig/ikas

Official setsig Proof-of-Physical-Presence integration for ikas merchants.

## Features

- **Category & Tag Filtering (`src/filters.ts`)**: Filters incoming ikas order items by category slug/name and product tags so standard shipped goods are skipped automatically.
- **Cryptographic Verification (`src/hmac.ts`)**: Constant-time (`crypto.timingSafeEqual`) webhook verification with 300-second replay protection for both ikas and setsig webhooks, plus stateless check-in link token signing.
- **ikas GraphQL & Venue Auto-Mapping (`src/ikas-graphql.ts`)**:
  - OAuth 2.0 client credentials token exchange.
  - `listStockLocations` query mapped directly to setsig `venues` creation/sync payloads.
  - Order note and `CHECKED_IN` tag synchronization after physical presence verification.
- **Webhook Orchestrator (`src/webhook-handler.ts`)**: Handles `store/order/created` (issues stateless check-in URL + optional AVCI CMS consent receipt) and `session.verified` (syncs cryptographic proof back to the ikas order).
- **Embedded Admin Kiosk (`src/kiosk-embed.ts`)**: Client-safe helper for rendering a live venue dynamic QR kiosk inside ikas Admin using `pk_live_` exclusively.
- **Pre-Filled 1-Step Consent (`src/avci-consent.ts`)**: AVCI CMS `TermsModule` integration with `x-avci-client`, `x-avci-secret`, `x-avci-api-key`, and `x-avci-language`.

## Typecheck & Build

```bash
npm run typecheck
npm run build
```
