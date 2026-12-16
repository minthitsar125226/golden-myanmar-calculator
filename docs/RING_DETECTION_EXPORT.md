# Ring Detection Model Export

This workflow exports the trained RF-DETR Small model for Android testing.
It is intentionally separate from the gold-market Worker and runs only when
manually dispatched from the feature branch.

## Current model

- Roboflow project: `goldsmithsmyanmar/ring-detection-qv7w2-kowhc`
- Dataset version: `1` (387 train / 48 validation / 49 test images)
- Model: `goldsmithsmyanmar/ring-detection-qv7w2-kowhc-1-rfdetr-small-t1`
- Test mAP@50: `98.83%`
- Test mAP@50:95: `97.07%`
- Test precision / recall / F1: `96.4% / 98.1% / 97.2%`
- Test evaluation median latency: `16.98 ms` (Roboflow evaluation runtime,
  not an Android-device benchmark)
- Starting confidence threshold: `0.39`

The training run reports `finished`, although its recorded epoch history
contains epochs 0–30 while the submitted target was 100. The platform response
does not expose a stop reason. The independent test evaluation above is
complete; do not interpret the training epoch count as 100.

## One-time GitHub setup

1. Open repository **Settings → Secrets and variables → Actions**.
2. Create a repository secret named `ROBOFLOW_API_KEY`.
3. Use a Roboflow API key with permission to read the trained model/version.
   Do not paste the key into source files, workflow inputs, or commit history.
4. Open **Actions → Export Ring Detection Model → Run workflow**.
5. Select branch `feature/ring-detection-hybrid-ai` and run the workflow.

The workflow downloads the trained checkpoint through the Roboflow Python SDK,
exports ONNX as a portable reference and FP16 TFLite as the first Android
candidate, then runs a runtime smoke test. The original checkpoint is removed
from the job workspace and is not uploaded as an artifact.

## Output and remaining validation

A successful run uploads `ring-detection-mobile-model` with the exported
model files and `export-metadata.json`. Download the artifact from the
completed GitHub Actions run.

The FP16 TFLite artifact is not yet a production-ready Android integration.
It must still be tested on a physical Android device for:
- model load and operator compatibility with the chosen LiteRT/TFLite Android runtime;
- preprocessing and bounding-box decoding parity with Roboflow evaluation;
- latency, memory use, APK size and thermal behavior;
- offline inference with airplane mode enabled.

Do not commit model weights or API keys to the repository. Do not modify `main`
or the existing `gold-market-api` Worker as part of this workflow.
