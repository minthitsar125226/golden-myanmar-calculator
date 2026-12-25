# Gold Market Dashboard API

The app's Gold Market tab reads a combined snapshot from the Cloudflare Worker.

## Market data

- **Domestic Myanmar gold:** SetLive buy/sell quotes by provider grade, in MMK per kyattha.
- **International spot gold:** GoldAPI.net XAU/USD. `bid` is displayed as အဝယ်ဈေး and `ask` as အရောင်းဈေး, in USD per Troy Ounce.

## Update schedule

The Worker fetches both providers at these Myanmar local times:

- 09:00 (UTC 02:30)
- 13:00 (UTC 06:30)
- 17:00 (UTC 10:30)

The app reads the latest stored snapshot from the Worker. Opening the tab and its five-minute foreground refresh read Cloudflare KV only; they do not call either provider.

## Cloudflare Worker

- Worker: `gold-market-api`
- KV binding: `GOLD_MARKET_KV`
- Domestic provider secret: `SETLIVE_API_KEY`
- International provider secret: `GOLDAPI_API_KEY`

GoldAPI.net endpoint: `GET https://app.goldapi.net/api/price/xau/usd` with the `x-api-key` request header. The API key must remain a Worker secret and must never be included in `VITE_*`, browser JavaScript, Android assets, or the APK. The returned `bid` and `ask` fields are used directly; `price` is never substituted for a missing side. If the provider omits its quote timestamp, the Worker records retrieval time and labels `timestamp_basis` as `retrieved_at`.

The Worker validates both providers before replacing the combined snapshot. If either provider fails, it retains the previous good snapshot. Stored data expires after 48 hours.

## Sources

- SetLive Market Prices API: https://setlive.myanmarnode.com/en/api-docs
- GoldAPI.net documentation: https://www.goldapi.net/docs

Confirm provider plan, usage terms and attribution requirements before production release. All quotes are indicative and may differ from actual shop transaction prices.
\n\n## Financial Market currency endpoint\n\n`GET /api/financial-market/currencies` proxies the SetLive public market-prices feed and normalizes available currency buy/sell rows into MMK. The response includes source, quote timestamp, and stale flag. SetLive states that its compiled market prices are for reference only and are not verified dealer quotes; the app must label them indicative/reference data, not actual executable market prices. Source: https://setlive.myanmarnode.com/en/api-docs\n