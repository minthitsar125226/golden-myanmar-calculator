import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "./index.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

function currency(code, buy, sell, recordedAt = new Date(Date.now() - 60_000).toISOString(), overrides = {}) {
  return {
    series: { kind: "currency", code, quote_currency: "MMK", name: { en: code } },
    quote: { recorded_at: recordedAt, buy: String(buy), sell: String(sell), buy_change: "0", sell_change: "0" },
    stale: false,
    ...overrides,
  };
}

function mockSetLive(rows) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
    result: 1,
    data: { currencies: rows },
  }), { status: 200, headers: { "Content-Type": "application/json" } })));
}

describe("gold-market Worker currency endpoint", () => {
  it("returns only quotes with valid codes, MMK base, timestamps and ordered positive prices", async () => {
    mockSetLive([
      currency("USD", 4400, 4450),
      currency("USD", 4410, 4460),
      currency("EUR", 4700, 4690),
      currency("GBP", 5500, 5600, "2027-01-01T00:00:00.000Z"),
      currency("JPY1", 30, 31),
      currency("SGD", 3300, 3310, "not-a-date"),
      currency("THB", 120, 121, new Date(Date.now() - 60_000).toISOString(), {
        series: { kind: "currency", code: "THB", quote_currency: "USD" },
      }),
    ]);

    const response = await worker.fetch(
      new Request("https://gold-market-api.example/api/financial-market/currencies"),
      { SETLIVE_API_KEY: "test-key" },
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.currencies.map((item) => item.code)).toEqual(["USD"]);
    expect(payload.currencies[0]).toMatchObject({ buy: 4400, sell: 4450, quote_currency: "MMK" });
    expect(Number.isNaN(Date.parse(payload.updated_at))).toBe(false);
  });

  it("returns a controlled upstream error when every currency quote is invalid", async () => {
    mockSetLive([currency("USD", 4500, 4400)]);

    const response = await worker.fetch(
      new Request("https://gold-market-api.example/api/financial-market/currencies"),
      { SETLIVE_API_KEY: "test-key" },
    );
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.result).toBe(0);
    expect(payload.message).toContain("ဒေတာရယူမရပါ");
  });

  it("does not call SetLive when the server-side API secret is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await worker.fetch(
      new Request("https://gold-market-api.example/api/financial-market/currencies"),
      {},
    );

    expect(response.status).toBe(502);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
