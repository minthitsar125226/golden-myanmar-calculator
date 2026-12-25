const CACHE_KEY = "latest-gold-market-quotes-v1";
const DOMESTIC_REFRESH_ATTEMPT_KEY = "last-domestic-refresh-attempt-v1";
const MAX_DOMESTIC_QUOTE_AGE_MS = 6 * 60 * 60 * 1000;
const MIN_DOMESTIC_REFRESH_INTERVAL_MS = 4 * 60 * 60 * 1000;
const SETLIVE_URL = "https://setlive.myanmarnode.com/api/v1/market-prices/gold";
const SETLIVE_CURRENCIES_URL = "https://setlive.myanmarnode.com/api/v1/market-prices";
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

function getLatestDomestic16PaeQuote(quotes) {
  return (Array.isArray(quotes) ? quotes : [])
    .filter((item) => item?.series?.code?.toLowerCase() === "16peye")
    .sort((a, b) => Date.parse(b.quote?.recorded_at || "") - Date.parse(a.quote?.recorded_at || ""))[0] || null;
}

function isDomesticQuoteFresh(quote, now = Date.now()) {
  if (!quote || quote.stale === true || quote.series?.quote_currency !== "MMK") return false;
  const recordedAt = Date.parse(quote.quote?.recorded_at || "");
  const buy = Number(quote.quote?.buy);
  const sell = Number(quote.quote?.sell);
  const age = now - recordedAt;
  return Number.isFinite(recordedAt) && age >= -5 * 60_000 && age <= MAX_DOMESTIC_QUOTE_AGE_MS &&
    Number.isFinite(buy) && buy > 0 && Number.isFinite(sell) && sell >= buy;
}

function getDomesticQuotes(payload) {
  const quotes = Array.isArray(payload.data)
    ? payload.data
    : (payload.data?.gold || payload.data?.data || []);
  if (payload.result === 0 || !Array.isArray(quotes) || quotes.length === 0) {
    throw new Error(payload.message || "SetLive returned no domestic gold quotes.");
  }

  const valid = quotes.filter((item) =>
    Boolean(item?.series?.code) &&
    item?.series?.quote_currency === "MMK" &&
    Boolean(item?.quote?.recorded_at) &&
    Number.isFinite(Number(item.quote?.buy)) && Number(item.quote.buy) > 0 &&
    Number.isFinite(Number(item.quote?.sell)) && Number(item.quote.sell) >= Number(item.quote.buy),
  );

  if (valid.length === 0) throw new Error("SetLive response contained no valid buy/sell quotes.");
  return valid;
}

function getInternationalQuote(payload) {
  // GoldAPI.net's /api/price endpoint may use symbol/datetime aliases.
  // Never substitute the midpoint/spot price for a missing bid or ask.
  const metalCandidates = [payload?.metal, payload?.symbol]
    .map((value) => String(value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""));
  // Providers may return XAU/USD, XAUUSD, or the metal name "Gold".
  const isXau = metalCandidates.some((value) => value === "GOLD" || value === "XAU" || value.startsWith("XAU"));
  const currency = String(payload?.currency ?? "").trim().toUpperCase();
  const bid = Number(payload?.bid);
  const ask = Number(payload?.ask);
  const rawTimestamp = payload?.timestamp ?? payload?.datetime ?? payload?.updatedAt;
  const providerTimestamp = typeof rawTimestamp === "number"
    ? rawTimestamp
    : Date.parse(String(rawTimestamp || "")) / 1000;
  // If the provider omits its quote timestamp, record our retrieval time
  // and explicitly label it as retrieval time rather than provider quote time.
  const hasProviderTimestamp = Number.isFinite(providerTimestamp) && providerTimestamp > 0;
  const timestamp = hasProviderTimestamp ? providerTimestamp : Date.now() / 1000;

  const missing = [];
  if (!isXau) missing.push("metal/symbol=XAU");
  if (currency !== "USD") missing.push("currency=USD");
  if (!Number.isFinite(bid) || bid <= 0) missing.push("bid");
  if (!Number.isFinite(ask) || ask <= 0 || ask < bid) missing.push("ask");

  if (missing.length) {
    const keys = payload && typeof payload === "object" ? Object.keys(payload).filter((key) => !/key|token|secret|auth/i.test(key)) : [];
    throw new Error("GoldAPI.net response missing/invalid fields: " + missing.join(", ") + "; response fields: " + keys.join(", "));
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
      timestamp_basis: hasProviderTimestamp ? "provider" : "retrieved_at",
      buy: String(bid),
      buy_change: null,
      sell: String(ask),
      sell_change: null,
      source: [ "GoldAPI.net", payload.exchange, hasProviderTimestamp ? null : "ရယူစစ်ဆေးချိန် (provider timestamp မပါ)" ].filter(Boolean).join(" · "),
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

async function requestGoldApiPath(path, apiKey) {
  const url = new URL("https://app.goldapi.net" + path);
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json", "x-api-key": apiKey },
    signal: AbortSignal.timeout(15_000),
  });
  const responseText = await response.text();
  if (!response.ok) {
    let providerMessage = "";
    try {
      const errorPayload = JSON.parse(responseText);
      providerMessage = errorPayload.message || errorPayload.error || errorPayload.detail || errorPayload.description || "";
    } catch { providerMessage = responseText.slice(0, 240); }
    if (providerMessage.includes(apiKey)) providerMessage = "[redacted]";
    throw new Error("GoldAPI.net " + path + " HTTP " + response.status + (providerMessage ? ": " + providerMessage : ""));
  }
  try { return JSON.parse(responseText); }
  catch { throw new Error("GoldAPI.net " + path + " returned a non-JSON response."); }
}

async function fetchInternationalQuote(env) {
  if (!env.GOLDAPI_API_KEY) throw new Error("GOLDAPI_API_KEY secret is not configured.");
  try {
    return getInternationalQuote(await requestGoldApiPath("/api/price/xau/usd", env.GOLDAPI_API_KEY));
  } catch (primaryError) {
    const message = primaryError instanceof Error ? primaryError.message : String(primaryError);
    throw primaryError;
  }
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
    ? domesticResult.value.map((item) => ({ ...item, stale: !isDomesticQuoteFresh(item) }))
    : previousQuotes.filter((item) => item?.series?.code !== "XAU/USD").map((item) => ({ ...item, stale: true }));
  // Record the last upstream attempt separately from the combined snapshot timestamp.
  // A fresh XAU/USD update must not disguise an old domestic Myanmar gold quote.
  await env.GOLD_MARKET_KV.put(DOMESTIC_REFRESH_ATTEMPT_KEY, String(Date.now()), { expirationTtl: 60 * 60 * 24 });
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
    if (url.pathname === "/api/market-prices/goldapi-check") {
      if (request.method !== "GET") return json({ message: "Method not allowed." }, 405);
      // A separate short-lived lock protects the provider quota. This diagnostic never reads or writes the gold quote snapshot.
      const lockKey = "goldapi-diagnostic-lock-v1";
      const lastRun = Number(await env.GOLD_MARKET_KV.get(lockKey) || 0);
      const remainingMs = 60_000 - (Date.now() - lastRun);
      if (lastRun > 0 && remainingMs > 0) {
        return json({ result: 0, provider: "GoldAPI.net", message: "စစ်ဆေးမှုကို မကြာသေးမီက လုပ်ထားပြီးပါပြီ။ ခဏစောင့်ပြီး ပြန်စစ်ပါ။", retry_after_seconds: Math.ceil(remainingMs / 1000) }, 429);
      }
      await env.GOLD_MARKET_KV.put(lockKey, String(Date.now()), { expirationTtl: 120 });
      try {
        const quote = await fetchInternationalQuote(env);
        return json({ result: 1, provider: "GoldAPI.net", data: quote, checked_at: new Date().toISOString() });
      } catch (error) {
        const diagnostic = error instanceof Error ? error.message : String(error);
        console.error("GoldAPI diagnostic failed:", diagnostic);
        return json({ result: 0, provider: "GoldAPI.net", diagnostic, checked_at: new Date().toISOString() }, 502);
      }
    }

    if (url.pathname === "/api/financial-market/currencies") {
      try {
        if (!env.SETLIVE_API_KEY) throw new Error("SETLIVE_API_KEY secret is not configured.");
        const response = await fetch(SETLIVE_CURRENCIES_URL, {
          headers: { Accept: "application/json", "X-API-Key": env.SETLIVE_API_KEY },
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) throw new Error("SetLive currency request failed with HTTP " + response.status + ".");
        const payload = await response.json();
        const rows = Array.isArray(payload.data?.currencies) ? payload.data.currencies : [];
        if (payload.result === 0 || !Array.isArray(rows) || !rows.length) {
          throw new Error(payload.message || "SetLive returned no currency market quotes.");
        }
        const now = Date.now();
        const seenCurrencyCodes = new Set();
        const currencies = rows.filter((item) => {
          const code = String(item?.series?.code || "").toUpperCase();
          const recordedAt = Date.parse(item?.quote?.recorded_at || "");
          const buy = Number(item?.quote?.buy);
          const sell = Number(item?.quote?.sell);
          const buyChange = item?.quote?.buy_change;
          const sellChange = item?.quote?.sell_change;
          const validChange = (value) => value == null || (value !== "" && Number.isFinite(Number(value)));
          const valid = item?.series?.kind === "currency" &&
            /^[A-Z]{3}$/.test(code) &&
            item?.series?.quote_currency === "MMK" &&
            Number.isFinite(recordedAt) && recordedAt <= now &&
            Number.isFinite(buy) && buy > 0 &&
            Number.isFinite(sell) && sell >= buy &&
            validChange(buyChange) && validChange(sellChange);
          if (!valid || seenCurrencyCodes.has(code)) return false;
          seenCurrencyCodes.add(code);
          return true;
        }).map((item) => ({
          code: String(item.series.code).toUpperCase(),
          name: item.series.name?.my || item.series.name?.en || String(item.series.code).toUpperCase(),
          buy: Number(item.quote.buy),
          sell: Number(item.quote.sell),
          buy_change: item.quote.buy_change == null ? null : Number(item.quote.buy_change),
          sell_change: item.quote.sell_change == null ? null : Number(item.quote.sell_change),
          recorded_at: item.quote.recorded_at,
          source: item.quote.source || "SetLive market feed",
          stale: Boolean(item.stale),
          quote_currency: "MMK",
          quote_type: item.series.quote_type || "two_way",
        }));
        if (!currencies.length) throw new Error("SetLive currency response contained no valid live buy/sell quotes.");
        const latestRecordedAt = Math.max(...currencies.map((item) => Date.parse(item.recorded_at)));
        return json({
          source: "SetLive Myanmar currency market feed",
          source_url: "https://setlive.myanmarnode.com/",
          updated_at: new Date(latestRecordedAt).toISOString(),
          base: "MMK",
          currencies,
          indicative_only: true,
        }, 200, { "Cache-Control": "public, max-age=30, s-maxage=30" });
      } catch (error) {
        const diagnostic = error instanceof Error ? error.message : String(error);
        console.error("SetLive currency feed failed:", diagnostic);
        return json({ result: 0, message: "ပြင်ပဈေးကွက် ငွေလဲနှုန်း ဒေတာရယူမရပါ။", diagnostic }, 502);
      }
    }

    if (url.pathname !== "/api/market-prices/gold") return json({ message: "Not found." }, 404);

    let cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
    if (request.method === "POST") {
      let shouldFetch = !cached;
      if (cached) {
        try {
          const snapshot = JSON.parse(cached);
          const now = Date.now();
          const updatedAt = Date.parse(snapshot.updated_at || "");
          const snapshotAge = now - updatedAt;
          const latestDomestic = getLatestDomestic16PaeQuote(snapshot.data);
          const domesticNeedsRefresh = !isDomesticQuoteFresh(latestDomestic, now);
          const lastDomesticAttempt = Number(await env.GOLD_MARKET_KV.get(DOMESTIC_REFRESH_ATTEMPT_KEY) || 0);
          const refreshIntervalElapsed = !lastDomesticAttempt || now - lastDomesticAttempt >= MIN_DOMESTIC_REFRESH_INTERVAL_MS;
          // Refresh if the combined snapshot is four hours old, or if the domestic
          // 16-pae quote is stale and its own upstream retry interval has elapsed.
          // A recent XAU/USD update alone must not make an old Myanmar quote look current.
          shouldFetch = !Number.isFinite(updatedAt) ||
            snapshotAge >= MIN_DOMESTIC_REFRESH_INTERVAL_MS ||
            (domesticNeedsRefresh && refreshIntervalElapsed);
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
