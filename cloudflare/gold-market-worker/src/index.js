const CACHE_KEY = "latest-gold-market-quotes-v1";
const SETLIVE_URL = "https://setlive.myanmarnode.com/api/v1/market-prices/gold";
const GOLDAPI_URL = "https://app.goldapi.net/price/XAU/USD";
const CBM_FX_URL = "https://forex.cbm.gov.mm/api/latest";
const CBM_CURRENCIES_URL = "https://forex.cbm.gov.mm/api/currencies";
const METALS_URL = "https://api.goldprice.dev/v1/prices";
const COMMODITIES_CACHE_KEY = "financial-market-commodities-v1";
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
  const previousRaw = await env.GOLD_MARKET_KV.get(CACHE_KEY);
  let previous = null;
  try { previous = previousRaw ? JSON.parse(previousRaw) : null; } catch { previous = null; }

  const [domesticResult, internationalResult] = await Promise.allSettled([
    fetchDomesticQuote(env),
    fetchInternationalQuote(env),
  ]);
  const previousQuotes = Array.isArray(previous?.data) ? previous.data : [];
  const domestic = domesticResult.status === "fulfilled"
    ? domesticResult.value
    : previousQuotes.filter((item) => item?.series?.code !== "XAU/USD").map((item) => ({ ...item, stale: true }));
  const international = internationalResult.status === "fulfilled"
    ? [internationalResult.value]
    : previousQuotes.filter((item) => item?.series?.code === "XAU/USD").map((item) => ({ ...item, stale: true }));

  const data = [...domestic, ...international];
  if (data.length === 0) {
    const reasons = [domesticResult, internationalResult]
      .filter((result) => result.status === "rejected")
      .map((result) => result.reason instanceof Error ? result.reason.message : String(result.reason));
    throw new Error(reasons.join(" | ") || "No market quotes available.");
  }

  const warnings = [];
  if (domesticResult.status === "rejected") warnings.push("ပြည်တွင်းဈေးနှုန်း ရယူမရပါ။ ယခင်ဒေတာရှိပါက ဆက်လက်ပြသထားသည်။");
  if (internationalResult.status === "rejected") warnings.push("ကမ္ဘာ့ရွှေဈေး ရယူမရပါ။ ယခင်ဒေတာရှိပါက ဆက်လက်ပြသထားသည်။");

  const payload = {
    result: 1,
    data,
    warnings,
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
    if (url.pathname === "/api/financial-market/currencies") {
      try {
        const [ratesResponse, namesResponse] = await Promise.all([
          fetch(CBM_FX_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000) }),
          fetch(CBM_CURRENCIES_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000) }),
        ]);
        if (!ratesResponse.ok || !namesResponse.ok) {
          throw new Error("CBM FX API request failed (rates: HTTP " + ratesResponse.status + ", currencies: HTTP " + namesResponse.status + ").");
        }
        const [ratesPayload, namesPayload] = await Promise.all([ratesResponse.json(), namesResponse.json()]);
        if (!ratesPayload?.rates || typeof ratesPayload.rates !== "object") throw new Error("CBM FX API returned an invalid rates payload.");
        const currencies = Object.entries(ratesPayload.rates)
          .filter(([code, value]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(Number(value)) && Number(value) > 0)
          .map(([code, value]) => ({ code, name: namesPayload?.currencies?.[code] || code, rate: Number(value) }))
          .sort((a, b) => a.code.localeCompare(b.code));
        return json({
          source: "Central Bank of Myanmar",
          source_url: "https://forex.cbm.gov.mm/",
          description: ratesPayload.description || "Official daily reference rates",
          updated_at: ratesPayload.timestamp ? new Date(Number(ratesPayload.timestamp) * 1000).toISOString() : new Date().toISOString(),
          base: "MMK",
          usd_reference_mmk: Number(ratesPayload.rates.USD) || null,
          currencies,
          indicative_only: true,
        }, 200, { "Cache-Control": "public, max-age=3600, s-maxage=3600" });
      } catch (error) {
        const diagnostic = error instanceof Error ? error.message : String(error);
        console.error("CBM currency feed failed:", diagnostic);
        return json({ result: 0, message: "CBM ငွေလဲနှုန်း ဒေတာရယူမရပါ။", diagnostic }, 502);
      }
    }

    if (url.pathname === "/api/financial-market/commodities") {\n      try {\n        let snapshot = await env.GOLD_MARKET_KV.get(COMMODITIES_CACHE_KEY);\n        if (snapshot) {\n          try {\n            const parsed = JSON.parse(snapshot);\n            if (!parsed.updated_at || Date.now() - Date.parse(parsed.updated_at) > 10 * 60_000) snapshot = null;\n          } catch { snapshot = null; }\n        }\n        if (!snapshot) {\n          const response = await fetch(METALS_URL, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });\n          if (!response.ok) throw new Error("GoldPrice.dev request failed with HTTP " + response.status + ".");\n          const payload = await response.json();\n          if (!Array.isArray(payload.symbols)) throw new Error("GoldPrice.dev returned an invalid symbols list.");\n          const allowed = new Set(["XAU-USD-SPOT", "XAG-USD-SPOT", "XPT-USD-SPOT", "XPD-USD-SPOT", "HG-USD-SPOT"]);\n          const data = payload.symbols.filter((item) => allowed.has(item.symbol) && Number.isFinite(Number(item.price)) && Number(item.price) > 0).map((item) => ({\n            symbol: item.symbol,\n            name: ({ "XAU-USD-SPOT": "Gold", "XAG-USD-SPOT": "Silver", "XPT-USD-SPOT": "Platinum", "XPD-USD-SPOT": "Palladium", "HG-USD-SPOT": "Copper" })[item.symbol],\n            price: Number(item.price),\n            currency: item.quote_currency || "USD",\n            unit: item.unit || (item.symbol === "HG-USD-SPOT" ? "pound" : "troy_ounce"),\n            updated_at: item.computed_at || new Date().toISOString(),\n            stale: Boolean(item.is_stale),\n            delayed_minutes: Number(payload.delayed_minutes) || 0,\n          }));\n          if (!data.length) throw new Error("GoldPrice.dev returned no supported commodity prices.");\n          const next = JSON.stringify({ source: "GoldPrice.dev", source_url: "https://goldprice.dev/docs/api-reference", updated_at: new Date().toISOString(), data });\n          await env.GOLD_MARKET_KV.put(COMMODITIES_CACHE_KEY, next, { expirationTtl: 60 * 60 });\n          snapshot = next;\n        }\n        return new Response(snapshot, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600, s-maxage=600" } });\n      } catch (error) {\n        const diagnostic = error instanceof Error ? error.message : String(error);\n        console.error("Financial commodity feed failed:", diagnostic);\n        return json({ result: 0, message: "နိုင်ငံတကာ ကုန်စည်ဈေးနှုန်း ရယူမရပါ။", diagnostic }, 502);\n      }\n    }\n\n    if (url.pathname !== "/api/market-prices/gold") return json({ message: "Not found." }, 404);

    let cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
    if (request.method === "POST") {
      let shouldFetch = !cached;
      if (cached) {
        try {
          const snapshot = JSON.parse(cached);
          const updatedAt = Date.parse(snapshot.updated_at || "");
          // Keep provider usage within the three scheduled updates per day.
          // A manual check fetches only when the stored snapshot is absent or at least four hours old.
          shouldFetch = !Number.isFinite(updatedAt) || Date.now() - updatedAt >= 4 * 60 * 60 * 1000;
        } catch {
          shouldFetch = true;
        }
      }
      if (shouldFetch) {
        try {
          await updateSnapshot(env);
          cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
        } catch (error) {
          const diagnostic = error instanceof Error ? error.message : String(error);
          console.error("Market snapshot update failed:", diagnostic);
          return json({
            result: 0,
            message: "ဈေးနှုန်းရင်းမြစ်မှ ဒေတာရယူမရသေးပါ။",
            diagnostic,
            checked_at: new Date().toISOString(),
          }, 502);
        }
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
