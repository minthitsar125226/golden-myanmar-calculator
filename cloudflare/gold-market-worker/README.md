# Gold Market Cloudflare Worker

This Worker fetches Myanmar domestic gold buy/sell quotes from SetLive and the global XAU/USD spot bid/ask from GoldAPI.net three times daily. It stores one combined snapshot in Workers KV. The app reads that snapshot only; it never calls either provider directly. The Worker also proxies the Central Bank of Myanmar's public daily reference-rate API for the Financial Market dashboard.

## Myanmar-time schedule

| Myanmar time (UTC+06:30) | Cron (UTC) |
| --- | --- |
| 09:00 | `30 2 * * *` |
| 13:00 | `30 6 * * *` |
| 17:00 | `30 10 * * *` |

Cloudflare Cron Triggers use UTC. These expressions match the intended Yangon schedule.

## Cloudflare resources

- Worker: `gold-market-api`
- KV namespace: `gold-market-quotes`
- KV binding: `GOLD_MARKET_KV`
- Secret: `SETLIVE_API_KEY` for domestic quotes
- Secret: `GOLDAPI_API_KEY` for international XAU/USD quotes

Do not commit either API key or put it in any `VITE_*` variable.

## Configure provider secrets

In Cloudflare Dashboard, open **Workers & Pages → gold-market-api → Settings → Variables and Secrets → Add → Secret**.

| Secret name | Used for |
| --- | --- |
| `SETLIVE_API_KEY` | Myanmar domestic gold buy/sell quotes |
| `GOLDAPI_API_KEY` | Global XAU/USD spot bid/ask |

GoldAPI.net is called server-side at `GET https://app.goldapi.net/price/XAU/USD?x-api-key=...`. The key is never returned to the app.

## API response

- Domestic SetLive records retain their provider buy/sell quotes, MMK values, purity/grade and timestamps.
- Global GoldAPI.net record is normalized to `series.code = XAU/USD`, `quote.buy = bid`, and `quote.sell = ask`.
- The global quote is denominated in USD per Troy Ounce. Bid is labelled အဝယ်ဈေး and Ask is labelled အရောင်းဈေး.
- `GET /api/market-prices/gold` returns the combined gold snapshot.
- `GET /api/financial-market/currencies` returns CBM daily reference rates and currency names, with a one-hour cache.
- `GET /api/financial-market/commodities` returns delayed spot prices for gold, silver, platinum, palladium and copper from GoldPrice.dev, cached for ten minutes in KV.
- `GET /health` returns service and schedule information.

The scheduled update validates both provider responses before replacing the combined snapshot. If either upstream provider fails, the previous good combined snapshot is retained. Snapshots expire after 48 hours. The app polls KV every five minutes while visible; this does not mean providers are queried every five minutes.

## Financial Market currency feed

The currency route reads `https://forex.cbm.gov.mm/api/latest` and `https://forex.cbm.gov.mm/api/currencies`. It labels these values as CBM reference rates, not retail exchange-shop bid/ask prices. The route does not convert a reference rate into an invented market rate.

## Attribution and price disclaimer

The dashboard links to SetLive and GoldAPI.net. Prices are indicative market references, not guaranteed shop transaction prices. Confirm actual prices with the relevant dealer before transacting.
