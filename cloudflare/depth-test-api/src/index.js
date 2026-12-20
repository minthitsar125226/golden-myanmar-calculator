const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

const MAX_REQUEST_CHARS = 1_800_000;
const MAX_IMAGE_CHARS = 1_500_000;
const MAX_DEPTH_CHARS = 220_000;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

function isBase64(value) {
  return typeof value === "string" && value.length > 0 && BASE64_PATTERN.test(value);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "goldsmith-depth-test-api",
        version: 2,
        features: ["metrics", "camera-image", "depth-grid", "ai-predictions", "same-frame-id", "report-assets"],
      });
    }

    if (url.pathname === "/submit" && request.method === "POST") {
      const declaredLength = Number(request.headers.get("content-length") || 0);
      if (declaredLength > MAX_REQUEST_CHARS) return json({ error: "payload_too_large", maxBytes: MAX_REQUEST_CHARS }, 413);

      let body;
      try {
        const raw = await request.text();
        if (raw.length > MAX_REQUEST_CHARS) return json({ error: "payload_too_large", maxBytes: MAX_REQUEST_CHARS }, 413);
        body = JSON.parse(raw);
      } catch {
        return json({ error: "invalid_json" }, 400);
      }

      if (!body || typeof body.metrics !== "object" || body.metrics === null || Array.isArray(body.metrics)) {
        return json({ error: "metrics_required" }, 400);
      }

      const image = typeof body.imageBase64 === "string" ? body.imageBase64 : null;
      const depth = typeof body.depthBase64 === "string" ? body.depthBase64 : null;
      const testType = String(body.testType || "live-depth").slice(0, 80);
      if (image && (!isBase64(image) || image.length > MAX_IMAGE_CHARS)) {
        return json({ error: "invalid_or_oversized_image_base64" }, 413);
      }
      if (depth && (!isBase64(depth) || depth.length > MAX_DEPTH_CHARS)) {
        return json({ error: "invalid_or_oversized_depth_base64" }, 413);
      }
      if (testType === "live-arcore-cloud-frame" && (!image || !depth)) {
        return json({ error: "arcore_frame_requires_image_and_depth" }, 400);
      }
      const metricsJson = JSON.stringify(body.metrics);
      if (metricsJson.length + (image?.length || 0) + (depth?.length || 0) > MAX_REQUEST_CHARS) {
        return json({ error: "payload_too_large", maxBytes: MAX_REQUEST_CHARS }, 413);
      }

      const id = crypto.randomUUID();
      const created = new Date().toISOString();
      await env.TESTS.prepare(
        "INSERT INTO depth_tests (id, created_at, device, app_version, test_type, payload_json, image_data, depth_data, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(
        id,
        created,
        String(body.device || "unknown").slice(0, 120),
        String(body.appVersion || "unknown").slice(0, 40),
        testType,
        metricsJson,
        image,
        depth,
        "received",
      ).run();

      return json({
        ok: true,
        id,
        createdAt: created,
        assets: { imageStored: Boolean(image), depthStored: Boolean(depth) },
        reportUrl: url.origin + "/report/" + id,
      });
    }

    const parts = url.pathname.split("/");
    if (parts.length === 3 && parts[1] === "report" &&
        /^[0-9a-f-]{36}$/i.test(parts[2]) && request.method === "GET") {
      const includeAssets = url.searchParams.get("includeAssets") === "1";
      const columns = "id, created_at, device, app_version, test_type, payload_json, status" +
        (includeAssets ? ", image_data, depth_data" : "");
      const row = await env.TESTS.prepare(
        "SELECT " + columns + " FROM depth_tests WHERE id = ?"
      ).bind(parts[2]).first();
      if (!row) return json({ error: "not_found" }, 404);

      const report = {
        id: row.id,
        created_at: row.created_at,
        device: row.device,
        app_version: row.app_version,
        test_type: row.test_type,
        status: row.status,
        metrics: JSON.parse(row.payload_json),
      };
      if (includeAssets) {
        report.assets = {
          imageBase64: row.image_data || null,
          depthBase64: row.depth_data || null,
          imageStored: Boolean(row.image_data),
          depthStored: Boolean(row.depth_data),
        };
      }
      return json(report);
    }

    return json({ error: "not_found" }, 404);
  },
};
