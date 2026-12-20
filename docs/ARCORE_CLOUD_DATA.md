# ARCore Cloud Data Capture

## Capture flow

On Android, the native ARCore renderer now captures the camera JPEG and the compact depth grid while processing the same `com.google.ar.core.Frame`. Each upload carries:

- `frameId`: an app-generated capture key combining capture time and ARCore frame count.
- `frameTimestampNs`: ARCore's monotonic frame timestamp.
- `imageBase64`: JPEG snapshot resized to a maximum edge of 640 px.
- `depthBase64`: Base64-encoded JSON containing a 24×24 grid of depth samples in millimeters, depth image dimensions, validity summary, reticle sample, camera intrinsics and pose.
- `metrics`: matching frame metadata plus Roboflow model version, inference time, confidence threshold and ring bounding boxes.

The camera image and depth image are obtained from the same ARCore Frame. This proves capture provenance, not pixel-perfect registration. The report explicitly keeps `pixelReprojectionValidated: false`; do not use the current bounding boxes and depth grid as a calibrated ring-diameter measurement.

## Cloud storage

The Android app posts the combined report to `https://depth-test-api.minthitsaraung06.workers.dev/submit`. The Worker stores report metadata in D1 `depth_tests.payload_json`, the JPEG in `image_data`, and the compact depth payload in `depth_data`.

- `GET /health` reports the deployed API version and supported capture features.
- `GET /report/{uuid}` returns report metadata and metrics.
- `GET /report/{uuid}?includeAssets=1` includes the stored Base64 image and depth payloads.

The report UUID is an unguessable bearer-style link. Anyone who receives it can view the report and, with `includeAssets=1`, its camera-derived data. Do not post report links publicly. Uploads are intended for explicit test sessions, not silent background collection.

## Manual validation

1. Install the APK built from `feature/ring-detection-hybrid-ai` on an ARCore Depth-capable Android device.
2. Open Ring Detection, start **Live AI + ARCore Camera**, and point the camera at a ring in a well-lit scene.
3. Wait for the Cloud Report card to show a successful save and open its report link.
4. Verify that `metrics.frame.frameId` matches `assets.depthBase64`'s decoded `frameId`, and that both image and depth are marked stored.
5. Repeat with a scene where no ring is visible. The negative prediction should also be retained for evaluation.
6. Compare ring-size measurements against a digital caliper or ring mandrel in a separately controlled accuracy study.

The Worker request limit is approximately 1.8 MB. The Android capture uses a 640 px JPEG and a 24×24 depth grid to stay within that bound. Long-term retention, deletion controls and migration of larger image volumes to R2 remain separate follow-up work.
