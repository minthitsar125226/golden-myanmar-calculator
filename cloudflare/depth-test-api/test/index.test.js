import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

function makeEnv() {
  const rows = new Map();
  return {
    rows,
    TESTS: {
      prepare() {
        return {
          values: [],
          bind(...values) { this.values = values; return this; },
          async run() {
            const [id, created_at, device, app_version, test_type, payload_json, image_data, depth_data, status] = this.values;
            rows.set(id, { id, created_at, device, app_version, test_type, payload_json, image_data, depth_data, status });
            return { success: true };
          },
          async first() { return rows.get(this.values[0]) || null; },
        };
      },
    },
  };
}

const request = (path, method = "GET", body) => new Request(`https://unit.test${path}`, {
  method,
  headers: body ? { "Content-Type": "application/json" } : {},
  body: body ? JSON.stringify(body) : undefined,
});

test("health endpoint returns feature list", async () => {
  const response = await worker.fetch(request("/health"), makeEnv());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});

test("rejects malformed JSON and missing metrics", async () => {
  const env = makeEnv();
  const malformed = await worker.fetch(new Request("https://unit.test/submit", { method: "POST", body: "{bad" }), env);
  assert.equal(malformed.status, 400);
  const response = await worker.fetch(request("/submit", "POST", { testType: "x" }), env);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "metrics_required");
});

test("ARCore frame requires both image and depth assets", async () => {
  const response = await worker.fetch(request("/submit", "POST", {
    testType: "live-arcore-cloud-frame",
    metrics: {},
  }), makeEnv());
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "arcore_frame_requires_image_and_depth");
});

test("stores ARCore report assets and retrieves them only when requested", async () => {
  const env = makeEnv();
  const response = await worker.fetch(request("/submit", "POST", {
    testType: "live-arcore-cloud-frame",
    metrics: { frameId: "test-frame-1", detectionCount: 1 },
    imageBase64: "aGVsbG8=",
    depthBase64: "eyJkZXB0aCI6WzEwMF19",
    device: "test-device",
    appVersion: "test-v1",
  }), env);
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.ok, true);
  assert.equal(saved.assets.imageStored, true);
  assert.equal(saved.assets.depthStored, true);

  const metadata = await worker.fetch(request(`/report/${saved.id}`), env);
  const report = await metadata.json();
  assert.equal(report.metrics.frameId, "test-frame-1");
  assert.equal(report.assets, undefined);

  const assets = await worker.fetch(request(`/report/${saved.id}?includeAssets=1`), env);
  const withAssets = await assets.json();
  assert.equal(withAssets.assets.imageBase64, "aGVsbG8=");
  assert.equal(withAssets.assets.depthBase64, "eyJkZXB0aCI6WzEwMF19");
});

test("rejects invalid base64 assets", async () => {
  const response = await worker.fetch(request("/submit", "POST", {
    metrics: {},
    imageBase64: "not base64!",
  }), makeEnv());
  assert.equal(response.status, 413);
});
