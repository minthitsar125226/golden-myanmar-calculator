# Gold Market Dashboard API

The app's Gold Market tab reads domestic Myanmar gold buy/sell quotes from a server-side proxy.

## App configuration

Set this build-time variable to the HTTPS URL of your own backend endpoint:

```env
VITE_GOLD_MARKET_API_URL=https://your-api.example.com/api/market-prices/gold
```

If it is omitted, the app requests the same-origin path `/api/market-prices/gold`.

## Required backend behavior

The backend must call the market data provider and return its JSON response to the app. The current adapter accepts the SetLive response shape:

```json
{
  "result": 1,
  "message": "Request completed successfully.",
  "data": [
    {
      "series": {
        "kind": "myanmar_gold",
        "code": "16peye",
        "name": { "my": "၁၆ ပဲရည်", "en": "16 Pe Ye" },
        "unit": "kyattha",
        "quote_type": "two_way",
        "quote_currency": "MMK"
      },
      "quote": {
        "recorded_at": "2026-09-11T15:59:37+06:30",
        "date": "2026-09-11",
        "buy": "10050000",
        "buy_change": "20000",
        "sell": "10120000",
        "sell_change": "20000",
        "source": "feed"
      },
      "stale": false
    }
  ]
}
```

The dashboard displays every returned grade as MMK per kyattha, with buy/sell prices, change from the previous quote, source and provider timestamp.

## Security requirements

- Never put a SetLive API key in `VITE_*`, browser JavaScript, Android assets, or the APK. Vite variables prefixed with `VITE_` are public.
- Store the provider key as a server-side secret (for example `SETLIVE_API_KEY`) and send it to SetLive in the `X-API-Key` header.
- The backend should request `GET https://setlive.myanmarnode.com/api/v1/market-prices/gold`.
- Apply server-side caching/rate limiting and return the provider's `stale` flag and `recorded_at` timestamp unchanged.
- Allow only the app's expected origins where applicable; do not expose a generic proxy.
- Return appropriate HTTP status codes for authentication, rate-limit and provider failures.

## Refresh and offline behavior

The app refreshes on opening the Gold Market tab and every 60 seconds while the app is visible. It caches the latest successful quote set locally and shows it with a warning if the network/provider request fails. A cached quote is never labelled as live; its original provider timestamp remains visible.

## Provider

SetLive Market Prices API documentation: https://setlive.myanmarnode.com/en/api-docs

Confirm the provider plan, data coverage, attribution requirements and production usage terms before release. Do not treat indicative market prices as a guaranteed shop quote.
