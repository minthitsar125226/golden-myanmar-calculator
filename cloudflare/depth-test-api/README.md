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

## Deploy

The live Worker is `depth-test-api` and is bound to the existing D1 database `goldsmith-depth-tests`. Deploy this directory with Wrangler after confirming the D1 database binding in the target account. Keep API keys and credentials out of the repository.

Image and depth payloads contain camera-derived data. Only run uploads with the test operator's knowledge and do not share report URLs publicly.
