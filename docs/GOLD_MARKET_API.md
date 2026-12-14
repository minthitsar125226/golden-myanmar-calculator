# Gold Market Dashboard API

The app's Gold Market tab reads domestic Myanmar gold buy/sell quotes from the Cloudflare Worker endpoint.

## Update schedule

The Worker is designed to fetch SetLive once at each of these Myanmar local times:

- 09:00 (UTC 02:30)
- 13:00 (UTC 06:30)
- 17:00 (UTC 10:30)

The app reads the latest stored snapshot from the Worker. Opening the tab and its five-minute foreground refresh do **not** call SetLive; they read Cloudflare KV only. The user can also refresh manually, which still reads the stored snapshot.

## App configuration

Set this build-time variable to the HTTPS URL of the deployed Worker endpoint:

```env
VITE_GOLD_MARKET_API_URL=https://gold-market-api.minthitsaraung06.workers.dev/api/market-prices/gold
```

If omitted, the app requests the same-origin path `/api/market-prices/gold`.

## Cloudflare Worker

Source code: `cloudflare/gold-market-worker/src/index.ts`.

- Worker name: `gold-market-api`
- KV namespace: `gold-market-quotes`
- KV binding: `GOLD_MARKET_KV`
- Secret: `SETLIVE_API_KEY`

The Worker calls `GET https://setlive.myanmarnode.com/api/v1/market-prices/gold` with the `X-API-Key` header, validates the buy/sell quote payload, and stores the last successful response in KV. It never overwrites a good snapshot after an upstream failure. Stored data expires after 48 hours; if no recent successful snapshot exists, the endpoint returns HTTP 503 rather than presenting indefinitely stale prices.

See `cloudflare/gold-market-worker/README.md` for secret configuration and operational details.

## Security requirements

- Never put a SetLive API key in `VITE_*`, browser JavaScript, Android assets, or the APK.
- Store the provider key as the Worker secret `SETLIVE_API_KEY`.
- The Worker is a fixed-purpose read-only API, not a generic proxy.
- The app displays provider timestamps and the provider's `stale` flag.
- The app must retain the SetLive attribution link and the indicative-price disclaimer.

## Provider

SetLive Market Prices API documentation: https://setlive.myanmarnode.com/en/api-docs

Confirm the provider plan, data coverage, attribution requirements and production usage terms before release. External-market quotes are indicative and may differ from actual shop transaction prices.
