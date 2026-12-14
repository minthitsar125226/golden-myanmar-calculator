export interface Env {
  GOLD_MARKET_KV: KVNamespace;
  SETLIVE_API_KEY?: string;
}

interface SetLiveQuote {
  series?: { code?: string };
  quote?: { buy?: string | number; sell?: string | number; recorded_at?: string };
}

interface SetLivePayload {
  result?: number;
  message?: string;
  data?: SetLiveQuote[] | { data?: SetLiveQuote[] };
}

const CACHE_KEY = "latest-gold-market-quotes-v1";
const PROVIDER_URL = "https://setlive.myanmarnode.com/api/v1/market-prices/gold";
const ALLOWED_CRONS = new Set(["30 2 * * *", "30 6 * * *", "30 10 * * *"]);

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function getQuotes(payload: SetLivePayload): SetLiveQuote[] {
  const quotes = Array.isArray(payload.data) ? payload.data : payload.data?.data;
  if (payload.result === 0 || !Array.isArray(quotes) || quotes.length === 0) {
    throw new Error(payload.message || "Provider returned no gold quotes.");
  }

  const valid = quotes.filter((item) =>
    Boolean(item?.series?.code) &&
    Boolean(item?.quote?.recorded_at) &&
    Number.isFinite(Number(item.quote?.buy)) &&
    Number.isFinite(Number(item.quote?.sell)),
  );

  if (valid.length === 0) throw new Error("Provider response contained no valid buy/sell quotes.");
  return valid;
}

async function updateSnapshot(env: Env): Promise<void> {
  if (!env.SETLIVE_API_KEY) throw new Error("SETLIVE_API_KEY secret is not configured.");

  const response = await fetch(PROVIDER_URL, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "X-API-Key": env.SETLIVE_API_KEY,
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`SetLive request failed with HTTP ${response.status}.`);
  }

  const payload = await response.json() as SetLivePayload;
  getQuotes(payload);

  await env.GOLD_MARKET_KV.put(CACHE_KEY, JSON.stringify(payload), {
    expirationTtl: 60 * 60 * 48,
    metadata: { fetchedAt: new Date().toISOString(), provider: "SetLive" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Accept, Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    if (request.method !== "GET") return json({ message: "Method not allowed." }, 405);
    if (url.pathname === "/health") {
      return json({ ok: true, service: "gold-market-api", schedule: ["09:00", "13:00", "17:00"], timezone: "Asia/Yangon" });
    }
    if (url.pathname !== "/api/market-prices/gold") return json({ message: "Not found." }, 404);

    const cached = await env.GOLD_MARKET_KV.get(CACHE_KEY);
    if (!cached) {
      return json({ result: 0, message: "ဈေးနှုန်းဒေတာ မရရှိသေးပါ။ ပထမဆုံး အချိန်ဇယားအလိုက် update ပြုလုပ်ပြီးမှ ရရှိပါမည်။" }, 503);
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

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    if (!ALLOWED_CRONS.has(controller.cron)) {
      console.warn("Ignoring unrecognized cron trigger:", controller.cron);
      return;
    }
    await updateSnapshot(env);
  },
} satisfies ExportedHandler<Env>;
