export interface Env {
  ROBOFLOW_API_KEY: string;
  ALLOWED_ORIGINS?: string;
}

const MODEL_ENDPOINT = "https://serverless.roboflow.com/ring-detection-qv7w2-kowhc/2";
const MAX_IMAGE_BASE64_CHARS = 12 * 1024 * 1024;
const DEFAULT_ORIGINS = ["https://localhost", "capacitor://localhost", "http://localhost"];

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS.join(","))
    .split(",").map((value) => value.trim()).filter(Boolean);
  // Allow the production Pages site and its unique preview deployments.
  const isModelTestPagesOrigin = !!origin &&
    /^https:\/\/([a-z0-9-]+\.)?goldsmith-ring-model-test\.pages\.dev$/i.test(origin);
  if (origin && (allowed.includes(origin) || isModelTestPagesOrigin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function json(data: unknown, status: number, headers: Headers): Response {
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, provider: "Roboflow Serverless", model: "V2 RF-DETR Small" }, 200, headers);
    }
    if (url.pathname !== "/detect" || request.method !== "POST") {
      return json({ error: "Not found. Use POST /detect." }, 404, headers);
    }
    if (!env.ROBOFLOW_API_KEY) return json({ error: "Roboflow API key is not configured on the Worker." }, 503, headers);

    let payload: { imageBase64?: unknown; confidence?: unknown };
    try {
      const raw = await request.text();
      if (raw.length > MAX_IMAGE_BASE64_CHARS + 1024) {
        return json({ error: "Image is too large. Please use an image under approximately 8 MB." }, 413, headers);
      }
      payload = JSON.parse(raw);
    } catch {
      return json({ error: "Request body must be JSON with imageBase64 and confidence." }, 400, headers);
    }

    if (typeof payload.imageBase64 !== "string" || !payload.imageBase64.length ||
        payload.imageBase64.length > MAX_IMAGE_BASE64_CHARS ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.imageBase64)) {
      return json({ error: "Invalid or oversized base64 image." }, 400, headers);
    }
    const confidence = typeof payload.confidence === "number"
      ? Math.max(0.1, Math.min(0.95, payload.confidence))
      : 0.5;

    try {
      const endpoint = new URL(MODEL_ENDPOINT);
      endpoint.searchParams.set("confidence", String(Math.round(confidence * 100)));
      endpoint.searchParams.set("overlap", "50");
      const response = await fetch(endpoint.toString(), {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.ROBOFLOW_API_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: payload.imageBase64,
      });
      const body = await response.text();
      headers.set("X-Model-Version", "2");
      if (!response.ok) {
        // Return a sanitized, bounded provider message for diagnosis.
        let providerMessage = body;
        try {
          const parsed = JSON.parse(body);
          providerMessage = typeof parsed.error === "string" ? parsed.error
            : typeof parsed.message === "string" ? parsed.message
            : JSON.stringify(parsed);
        } catch { /* keep plain-text response */ }
        providerMessage = providerMessage.replace(/[\\r\\n\\t]+/g, " ").slice(0, 500);
        return json({
          error: "Roboflow inference request failed.",
          providerStatus: response.status,
          providerMessage,
          hint: response.status === 401 || response.status === 403
            ? "Check Roboflow Private API Key and model access."
            : response.status === 404
            ? "Check Roboflow project/version endpoint."
            : response.status === 413
            ? "Image payload is too large."
            : undefined,
        }, response.status >= 500 ? 502 : response.status, headers);
      }
      return new Response(body, { status: 200, headers: new Headers([...headers, ["Content-Type", "application/json; charset=utf-8"], ["Cache-Control", "no-store"]]) });
    } catch {
      return json({ error: "Could not connect to Roboflow inference." }, 502, headers);
    }
  },
};
