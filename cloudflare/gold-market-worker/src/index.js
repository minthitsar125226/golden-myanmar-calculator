const CACHE_KEY = "latest-gold-market-quotes-v1";
const SETLIVE_URL = "https://setlive.myanmarnode.com/api/v1/market-prices/gold";
const GOLDAPI_URL = "https://app.goldapi.net/price/XAU/USD";
const ALLOWED_CRONS = new Set(["30 2 * * *", "30 6 * * *", "30 10 * * *"]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function getDomesticQuotes(payload) {
  const quotes = Array.isArray(payload.data) ? payload.data : payload.data?.data;
  if (payload.result === 0 || !Array.isArray(quotes) || quotes.length === 0) {
    throw new Error(payload.message || "SetLive returned no domestic gold quotes.");
  }

  const valid = quotes.filter((item) =>
    Boolean(item?.series?.code) &&
    Boolean(item?.quote?.recorded_at) &&
    Number.isFinite(Number(item.quote?.buy)) &&
    Number.isFinite(Number(item.quote?.sell)),
  );

  if (valid.length === 0) throw new Error("SetLive response contained no valid buy/sell quotes.");
  return valid;
}

function getInternationalQuote(payload) {
  const bid = Number(payload?.bid);
  const ask = Number(payload?.ask);
  const timestamp = Number(payload?.timestamp);
  if (payload?.metal !== "XAU" || payload?.currency !== "USD" ||
      !Number.isFinite(bid) || bid <= 0 ||
      !Number.isFinite(ask) || ask <= 0 || ask < bid ||
      !Number.isFinite(timestamp) || timestamp <= 0) {
    throw new Error("GoldAPI.net response did not contain a valid XAU/USD bid/ask quote.");
  }

  return {
    series: {
      code: "XAU/USD",
      name: { my: "ကမ္ဘာ့ရွှေဈေး (XAU/USD)", en: "World Gold Spot (XAU/USD)" },
      unit: "Troy Ounce",
      quote_currency: "USD",
    },
    quote: {
      recorded_at: new Date(timestamp * 1000).toISOString(),
      buy: String(bid),
      buy_change: null,
      sell: String(ask),
      sell_change: null,
      source: payload.exchange ? `GoldAPI.net · ${payload.exchange}` : "GoldAPI.net",
    },
    stale: false,
  };
}

async function fetchDomesticQuote(env) {
  if (!env.SETLIVE_API_KEY) throw new Error("SETLIVE_API_KEY secret is not configured.");
  const response = await fetch(SETLIVE_URL, {
    method: "GET",
    headers: { Accept: "application/json", "X-API-Key": env.SETLIVE_API_KEY },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`SetLive request failed with HTTP ${response.status}.`);
  return getDomesticQuotes(await response.json());
}

async function fetchInternationalQuote(env) {
  if (!env.GOLDAPI_API_KEY) throw new Error("GOLDAPI_API_KEY secret is not configured.");
  const url = new URL(GOLDAPI_URL);
  url.searchParams.set("x-api-key", env.GOLDAPI_API_KEY);
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`GoldAPI.net request failed with HTTP ${response.status}.`);
  return getInternationalQuote(await response.json());
}

async function updateSnapshot(env) {
  const [domestic, international] = await Promise.all([
    fetchDomesticQuote(env),
    fetchInternationalQuote(env),
  ]);
  const payload = {
    result: 1,
    data: [...domestic, international],
    updated_at: new Date().toISOString(),
  };

  await env.GOLD_MARKET_KV.put(CACHE_KEY, JSON.stringify(payload), {
    expirationTtl: 60 * 60 * 48,
    metadata: { fetchedAt: payload.updated_at, providers: "SetLive,GoldAPI.net" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Accept, Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (request.method !== "GET" && request.method !== "POST") return json({ message: "Method not allowed." }, 405);
    if (url.pathname === "/health") {
      return json({
        ok: true,
        service: "gold-market-api",
        providers: ["SetLive domestic gold", "GoldAPI.net XAU/USD"],
        schedule: ["09:00", "13:00", "17:00"],
        timezone: "Asia/Yangon",
      });
    }
    if (url.pathname !== "/api/market-prices/gold") return json({ message: "Not found." }, 404);

    let cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
    if (request.method === "POST" && !cached) {
      // Bootstrap only when the first scheduled snapshot has not arrived.
      // Once initialized, manual checks read the stored snapshot and use no extra provider credits.
      try {
        await updateSnapshot(env);
        cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
      } catch (error) {
        console.error("Initial market snapshot failed:", error);
        return json({ result: 0, message: "ဈေးနှုန်းရင်းမြစ်မှ ဒေတာရယူမရသေးပါ။ ခဏအကြာ ပြန်စစ်ပါ။" }, 502);
      }
    }
    if (!cached) {
      return json({ result: 0, message: "ဈေးနှုန်းဒေတာ မရရှိသေးပါ။ ပြန်စစ်ရန် နှိပ်ပါ။" }, 503);
    }

    return new Response(cached, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=60, s-maxage=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },

  async scheduled(controller, env) {
    if (!ALLOWED_CRONS.has(controller.cron)) {
      console.warn("Ignoring unrecognized cron trigger:", controller.cron);
      return;
    }
    await updateSnapshot(env);
  },
};
