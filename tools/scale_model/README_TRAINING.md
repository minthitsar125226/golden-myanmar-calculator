# Scale Model 3 — Experimental Regression Baseline

This trains a first image-to-inner-diameter (mm) regression baseline locally or in Google Colab. It is **not** a validated production measurement model.

## Dataset
Use the CSV template at `docs/scale-model/ring-diameter-dataset-template.csv`.
Required non-empty fields: `image_path`, `ring_id`, `inner_diameter_mm`.
Each label must come from an independent physical measurement (e.g. calibrated digital caliper / ring gauge), not from pixels or a previous AI estimate. Put images under the chosen image root. Example: CSV path `images/r001_top.jpg`, image root `/content/dataset` resolves to `/content/dataset/images/r001_top.jpg`.

## Colab / Python
1. Upload the dataset folder and CSV to Colab (or mount Drive).
2. Install: `pip install -r tools/scale_model/requirements-training.txt`
3. Run:
   `python tools/scale_model/train_scale_regression.py --csv /content/dataset/manifest.csv --image-root /content/dataset --epochs 25 --output /content/scale_model_best.pt`
4. Read the held-out ring test MAE, RMSE and bias. Keep all photos of one physical ring in the same split; script uses ring_id grouping.
5. Evaluate on more unseen physical rings and different phones/lighting before considering APK integration.

## Limitations
- Minimum guardrail is 10 labeled images across 5 rings; this is only enough to run a smoke experiment, not enough for reliable deployment.
- Suggested pilot: 30–50 physical rings, 5–10 views per ring; expand for different designs, sizes, cameras, and conditions.
- MobileNet image regression learns dataset-specific visual priors. A single RGB image has no guaranteed absolute scale. It can be wrong when camera distance, angle, perspective, or ring design changes.
- Current script saves a PyTorch checkpoint only. Android conversion (ONNX/TFLite), preprocessing parity, and app integration are separate steps and must be tested.
- Do not report a prediction as an exact measurement; display it as an estimate with confidence/uncertainty only after calibration.
