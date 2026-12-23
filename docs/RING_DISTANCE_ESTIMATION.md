# Ring-to-Camera Metric Depth Estimation — Experiment Plan

## Status

- Experiment branch: `feature/ring-metric-depth-estimation`
- Baseline: `feature/financial-market-dashboard` at `d9fa4acac686075efac46df885ca4f1f33acc782`
- App integration: not started
- Model inference: not yet run
- Accuracy: not yet measured
- No production code or production deployment changed

## Goal

Given one RGB photo, estimate the metric camera depth at the detected ring location. This is a prerequisite experiment for a later ring inner-diameter estimator; it is not itself a ring-size model.

## First candidate

**Depth Anything V2 Metric — Hypersim Indoor — Small (ViT-S)**

- 24.8M parameters.
- Metric output is expressed in metres by the official inference implementation.
- The indoor checkpoint is trained/fine-tuned on Hypersim synthetic indoor data.
- The official model documentation lists Small, Base, and Large indoor/outdoor metric checkpoints and recommends starting with the indoor model.
- Small checkpoint/model licensing is listed as Apache-2.0; preserve the upstream license and notices in any redistribution.
- Official implementation and checkpoints: https://github.com/DepthAnything/Depth-Anything-V2/tree/main/metric_depth
- Model card: https://huggingface.co/depth-anything/Depth-Anything-V2-Metric-Hypersim-Small

This is a candidate, not a validated choice. Hypersim indoor scenes do not establish accuracy for tiny, close-up, polished gold rings. Metallic reflections, macro focus, shallow depth of field, and ring scale may cause large errors.

## Existing app findings

The current `CameraRingScanner` is a browser-side heuristic scanner. It can locate an inner circular edge and use a 36 mm printed marker or an 85.60 mm bank-card edge to calculate pixels/mm. It does not currently infer metric camera-to-ring depth.

The existing scanner documentation correctly states that absolute millimetres cannot be recovered from an uncalibrated monocular image by geometric scale alone. This experiment evaluates whether a learned metric-depth prior can provide a useful estimate, but must not silently remove the reference/calibration safety path.

## Required inference pipeline

1. Reuse existing Ring Detector output to identify the ring bounding box.
2. Reuse the inner-ring segmentation output when available; otherwise use a conservative ring ROI.
3. Run the metric-depth model on the original full image with documented preprocessing.
4. Map the ring ROI/mask into the model output coordinates.
5. Compute robust statistics (median and interquartile range) from valid depth pixels. Do not sample a single pixel.
6. Return depth in metres and millimetres, plus confidence/quality flags and the selected ROI.
7. If the ring occupies too few depth pixels, is blurred/occluded, or depth dispersion is high, return “unreliable” rather than a fabricated measurement.

The model's per-pixel depth is camera-axis (Z) depth. If true straight-line lens-to-point range is required, use camera intrinsics and pixel coordinates to back-project the point. Record which distance convention is displayed.

## Evaluation protocol

Do not fine-tune or integrate into the app before this evaluation.

- Capture or assemble a held-out set of ring photos at measured camera-to-ring distances.
- Include close indoor distances (for example 5, 10, 15, 20, and 25 cm) only where the camera can focus and the measurement rig can be measured reliably.
- Measure from a defined camera reference plane (preferably the camera module/lens plane) to a defined ring surface point/plane. Keep this convention consistent.
- Record phone model, camera lens (main/macro/ultrawide), image dimensions, focus mode, and lighting.
- Include polished yellow gold, white gold, silver, dark backgrounds, bright backgrounds, different ring designs, and off-axis views.
- Split by physical ring identity and capture session, not random adjacent frames, to avoid leakage.
- Report MAE in cm, median absolute error, RMSE, percentage within ±5 mm and ±10 mm, failure rate, and inference latency.
- Compare predicted metric depth with a physical ruler/caliper measurement. Relative-depth visualization alone is not a pass.

Initial engineering gate (to be agreed against real capture results): at least 90% of valid held-out samples within ±10 mm over the intended working distance range, with explicit failure detection. Do not call the model accurate until this gate is met on independent rings and phone models.

## Android deployment investigation

The app uses Capacitor 8 and a WebView camera flow. Do not assume a PyTorch checkpoint can be loaded by Android or that an arbitrary ONNX export is correct.

Investigate in this order:

1. Reproduce official PyTorch inference on a small set of test photos.
2. Export to ONNX and compare pixel-wise output against PyTorch.
3. Benchmark ONNX Runtime Android and/or NCNN on representative Android devices.
4. Evaluate FP16 and INT8 only after numerical parity is established.
5. If native inference is selected, implement an isolated Capacitor plugin that accepts the captured image and returns depth statistics; keep the current scanner as fallback.
6. Confirm APK size, RAM, thermal behaviour, latency, and supported Android versions before app integration.

TFLite is not assumed to be a supported direct export target for this architecture. Do not promise a TFLite artifact until conversion and numerical parity are demonstrated.

## Decision gates

- Gate A: Official metric checkpoint inference works and returns plausible metre-scale output.
- Gate B: Ring ROI depth agrees with physical measurements on held-out close-up ring images.
- Gate C: Mobile export matches PyTorch within documented tolerance and runs acceptably on target devices.
- Gate D: Only after A–C, integrate into a separate experimental scanner flow. Keep reference-based calibration available until the depth path is independently validated.

## Safety against false precision

A monocular metric model predicts a learned estimate, not a physical range sensor. It may produce plausible-looking but wrong metre values for out-of-distribution close-up jewellery. The UI must show uncertainty/failure states and must not present unvalidated depth as an exact measurement.
