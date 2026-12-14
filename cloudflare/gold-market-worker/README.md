# Gold Market Cloudflare Worker

This Worker fetches SetLive Myanmar gold buy/sell quotes **three times daily** and stores the last successful provider response in Workers KV. App requests only read the stored snapshot; they never call SetLive directly.

## Myanmar-time schedule

| Myanmar time (UTC+06:30) | Cron (UTC) |
| --- | --- |
| 09:00 | `30 2 * * *` |
| 13:00 | `30 6 * * *` |
| 17:00 | `30 10 * * *` |

Cloudflare Cron Triggers use UTC. These expressions therefore match the intended Yangon schedule.

## Cloudflare resources

- Worker: `gold-market-api`
- KV namespace: `gold-market-quotes`
- KV binding: `GOLD_MARKET_KV`
- Secret: `SETLIVE_API_KEY`

The KV namespace has been provisioned in the connected Cloudflare account. Do not commit the SetLive API key or put it in any `VITE_*` variable.

## Configure the provider secret

In Cloudflare Dashboard, open **Workers & Pages → gold-market-api → Settings → Variables and Secrets → Add → Secret**.

- Name: `SETLIVE_API_KEY`
- Value: your SetLive API key

Save and deploy the new version. Keep this value private; do not paste it into GitHub, source code, or chat.

## Endpoints

- `GET /api/market-prices/gold` — returns the latest stored SetLive response.
- `GET /health` — service health and configured Yangon schedule.

The quote endpoint returns HTTP 503 until the first successful scheduled fetch. Successful snapshots expire after 48 hours so the app cannot silently present indefinitely old prices as current. Provider timestamps and the provider's `stale` flag are preserved.

## Operational notes

- The scheduled handler validates the response and writes KV only after a successful fetch.
- Provider errors do not overwrite the last good snapshot.
- The SetLive API key is sent only in the server-side `X-API-Key` header.
- The public endpoint is read-only and exposes only the provider's quote payload.
- Price quotes are indicative external-market data, not a guaranteed shop transaction price.
