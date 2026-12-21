const SEGMENT_MODEL_ENDPOINT = "https://serverless.roboflow.com/goldsmithsmyanmar/ring-clipping-aslui-3-rfdetr-seg-medium-t1";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const segmentRate = new Map();

export default {
  async fetch(request, env) {
    const MODEL_ENDPOINT = "https://serverless.roboflow.com/ring-detection-qv7w2-kowhc/2";
    const MAX = 12 * 1024 * 1024;
    const origins = (env.ALLOWED_ORIGINS || "https://localhost,capacitor://localhost,http://localhost").split(",").map((x) => x.trim());
    const headers = new Headers({
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    });
    const origin = request.headers.get("Origin");
    const pagesOrigin = !!origin && /^https:\/\/([a-z0-9-]+\.)?goldsmith-ring-model-test\.pages\.dev$/i.test(origin);
    if (origin && (origins.includes(origin) || pagesOrigin)) headers.set("Access-Control-Allow-Origin", origin);

    const json = (value, status = 200) => {
      const responseHeaders = new Headers(headers);
      responseHeaders.set("Content-Type", "application/json; charset=utf-8");
      responseHeaders.set("Cache-Control", "no-store");
      return new Response(JSON.stringify(value), { status, headers: responseHeaders });
    };
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        provider: "Roboflow Serverless",
        models: { detection: "RF-DETR Small V2", segmentation: "RF-DETR Seg Medium v3" },
        routes: ["/detect", "/segment"],
      });
    }

    if (url.pathname === "/detect" && request.method === "POST") {
      if (!env.ROBOFLOW_API_KEY) return json({ error: "Roboflow API key is not configured on the Worker." }, 503);
      let payload;
      try {
        const raw = await request.text();
        if (raw.length > MAX + 1024) return json({ error: "Image too large; use an image under approximately 8 MB." }, 413);
        payload = JSON.parse(raw);
      } catch {
        return json({ error: "Request body must be JSON with imageBase64 and confidence." }, 400);
      }
      if (typeof payload.imageBase64 !== "string" || !payload.imageBase64.length || payload.imageBase64.length > MAX || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.imageBase64)) {
        return json({ error: "Invalid or oversized base64 image." }, 400);
      }
      const confidence = typeof payload.confidence === "number" ? Math.max(0.1, Math.min(0.95, payload.confidence / 100)) : 0.5;
      try {
        const endpoint = new URL(MODEL_ENDPOINT);
        endpoint.searchParams.set("confidence", String(Math.round(confidence * 100)));
        endpoint.searchParams.set("overlap", "50");
        const response = await fetch(endpoint.toString(), {
          method: "POST",
          headers: { Authorization: "Bearer " + env.ROBOFLOW_API_KEY, "Content-Type": "application/x-www-form-urlencoded" },
          body: payload.imageBase64,
        });
        const text = await response.text();
        if (!response.ok) {
          let providerMessage = text;
          try { const parsed = JSON.parse(text); providerMessage = parsed.error || parsed.message || JSON.stringify(parsed); } catch {}
          return json({
            error: "Roboflow inference request failed.",
            providerStatus: response.status,
            providerMessage: String(providerMessage).replace(/[\r\n\t]+/g, " ").slice(0, 500),
          }, response.status >= 500 ? 502 : response.status);
        }
        const responseHeaders = new Headers(headers);
        responseHeaders.set("X-Model-Version", "2");
        responseHeaders.set("Content-Type", "application/json; charset=utf-8");
        responseHeaders.set("Cache-Control", "no-store");
        return new Response(text, { status: 200, headers: responseHeaders });
      } catch {
        return json({ error: "Could not connect to Roboflow inference." }, 502);
      }
    }

    if (url.pathname === "/segment" && request.method === "POST") {
      if (!env.ROBOFLOW_API_KEY) return json({ error: "Roboflow API key is not configured on the Worker." }, 503);
      const now = Date.now();
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      let bucket = segmentRate.get(ip);
      if (!bucket || now > bucket.resetAt) bucket = { count: 0, resetAt: now + 60_000 };
      bucket.count += 1;
      segmentRate.set(ip, bucket);
      if (bucket.count > 12) return json({ error: "Segmentation request limit reached. Wait one minute and try again." }, 429);

      let form;
      try { form = await request.formData(); } catch {
        return json({ error: "Request must use multipart/form-data with a file field." }, 400);
      }
      const file = form.get("file");
      if (!(file instanceof File)) return json({ error: "Missing image file. Send multipart field named file." }, 400);
      if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) return json({ error: "Image must be between 1 byte and 8 MB." }, 413);
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return json({ error: "Supported image types are JPEG, PNG and WebP." }, 415);

      const confidenceValue = Number(form.get("confidence"));
      const confidence = Number.isFinite(confidenceValue) ? Math.max(0.1, Math.min(0.95, confidenceValue)) : 0.5;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
        }
        const endpoint = new URL(SEGMENT_MODEL_ENDPOINT);
        endpoint.searchParams.set("confidence", String(Math.round(confidence * 100)));
        endpoint.searchParams.set("overlap", "50");
        const response = await fetch(endpoint.toString(), {
          method: "POST",
          headers: { Authorization: "Bearer " + env.ROBOFLOW_API_KEY, "Content-Type": "application/x-www-form-urlencoded" },
          body: btoa(binary),
        });
        const text = await response.text();
        if (!response.ok) {
          let providerMessage = text;
          try { const parsed = JSON.parse(text); providerMessage = parsed.error || parsed.message || JSON.stringify(parsed); } catch {}
          return json({
            error: "Roboflow segmentation inference failed.",
            providerStatus: response.status,
            providerMessage: String(providerMessage).replace(/[\r\n\t]+/g, " ").slice(0, 500),
          }, response.status >= 500 ? 502 : response.status);
        }
        const responseHeaders = new Headers(headers);
        responseHeaders.set("Content-Type", "application/json; charset=utf-8");
        responseHeaders.set("Cache-Control", "no-store");
        responseHeaders.set("X-Segmentation-Model", "ring-clipping-aslui-v3");
        return new Response(text, { status: 200, headers: responseHeaders });
      } catch {
        return json({ error: "Could not connect to Roboflow segmentation inference." }, 502);
      }
    }
    return json({ error: "Not found. Use GET /health, POST /detect or POST /segment." }, 404);
  },
};
