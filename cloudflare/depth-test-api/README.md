# Goldsmith ARCore Cloud Test API

This Worker receives ARCore test reports and stores structured metrics, camera snapshots and compact depth payloads in the existing `goldsmith-depth-tests` D1 database.

## Endpoints

- `GET /health`: API and feature status.
- `POST /submit`: stores report metadata in `payload_json`, the optional JPEG in `image_data`, and the compact Base64 depth-grid JSON in `depth_data`.
- `GET /report/{uuid}`: returns report metadata and metrics.
- `GET /report/{uuid}?includeAssets=1`: also returns the stored image and depth payloads. Treat this URL as a private bearer link because anyone holding the UUID can read the report assets.

## ARCore frame contract

For `testType: live-arcore-cloud-frame`, both `imageBase64` and `depthBase64` are required. The metrics include a shared `frameId` and ARCore frame timestamp. The image and depth are captured from the same ARCore Frame, but pixel-level image-to-depth reprojection is explicitly marked as not yet validated.

The D1 schema is already provisioned with `image_data` and `depth_data` columns. This Worker keeps legacy depth-only submissions backwards compatible. Requests are limited to approximately 1.8 MB; camera images are resized to 640 px on the Android side and depth is stored as a 24×24 millimeter grid plus camera geometry metadata.

## Local automated tests

Run from this directory with Node.js 20 or newer:

```sh
npm test
```

Tests cover health response, malformed/missing metrics, ARCore image+depth requirements, D1 report insert and metadata/assets retrieval, and invalid Base64 rejection. These are Worker unit tests with a mocked D1 binding; they do not replace a deployed Worker + real D1 integration test or a physical Android ARCore camera test.

## Cloud smoke-test acceptance

1. Open `/health` and verify `ok: true`.
2. Run the native Android ARCore Cloud AI Camera and wait for a report ID.
3. Verify the API upload response reports `imageStored: true` and `depthStored: true`.
4. Query D1 for `test_type = 'live-arcore-cloud-frame'` and confirm both asset columns are non-empty.
5. Open the report URL with `includeAssets=1` and verify the image, depth grid, shared frame ID, AI predictions and inference timing.
6. Confirm frame reprojection remains labeled unvalidated until a calibration test passes.

## Deploy

The live Worker is `depth-test-api` and is bound to the existing D1 database `goldsmith-depth-tests`. Deploy this directory with Wrangler after confirming the D1 database binding in the target account. Keep API keys and credentials out of the repository.

Image and depth payloads contain camera-derived data. Only run uploads with the test operator's knowledge and do not share report URLs publicly.
