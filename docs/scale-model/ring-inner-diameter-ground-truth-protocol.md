# Ring Inner-Diameter Scale Model — Ground-Truth Dataset Protocol

## Goal
Train and validate an experimental image-only estimator of a jewelry ring's inner diameter (mm), without requiring a bank card at inference time. This model is a learned estimate, not physical scale recovery: single RGB images do not uniquely encode absolute size. Keep the existing RF-DETR detector and inner-mask segmentation models unchanged.

## Dataset eligibility
- Public O-ring / washer imagery is auxiliary only. It is not representative of gold jewelry, polished metal, stone settings, band thickness, camera framing, or ring orientation.
- Detection/classification labels such as `Ring`, `good`, or `breakage` are not inner-diameter ground truth.
- Use only images paired with a physically measured inner diameter for supervised scale training.

## Ground truth
For every physical ring:
1. Measure the inside diameter using a calibrated ring mandrel or suitable digital caliper; record at least 2 perpendicular measurements.
2. Store the agreed target in mm (preferably mean of repeat measurements), instrument resolution, and operator.
3. If the ring is irregular, oval, or deformed, record both axes and mark it as non-circular; do not collapse it into a single label without a documented rule.
4. Photograph the same ring repeatedly, but keep all its images in one dataset split.

## Capture protocol
Capture multiple images per physical ring:
- top-down and slight tilt views;
- near, medium, and farther camera distances;
- diffuse light and controlled bright/dark backgrounds;
- polished, matte, patterned, stone-set and plain bands where available;
- ring fully visible, opening not occluded, avoid motion blur;
- record phone model, camera/lens, zoom, image dimensions, capture view, and lighting.
Do not include a bank card in the image used for image-only inference. Card/reference images can be stored separately for geometry-based baseline and validation.

## Manifest CSV
One row per image. Suggested columns:
`image_path,ring_id,inner_diameter_mm,inner_axis_a_mm,inner_axis_b_mm,measurement_method,measurement_resolution_mm,operator,camera_model,lens,zoom,view,lighting,background,split,notes`

Example (replace with actual measurements; these are schema examples only):
`images/ring_001_top.jpg,R001,16.20,16.10,16.30,digital_caliper,0.01,operator1,TECNO CK7n,rear-main,1x,top,diffuse,matte-white,train,`

## Split / leakage rules
- Split by `ring_id`, never by image file. No views of the same physical ring may cross train/validation/test.
- Suggested initial split: 70% train, 15% validation, 15% held-out test; keep size ranges and ring styles reasonably represented.
- Test set must be frozen before model selection.
- Report per-ring prediction (aggregate multiple views) as well as per-image performance.

## Evaluation
Report:
- MAE in mm;
- RMSE in mm;
- median absolute error;
- signed bias (prediction minus ground truth);
- percentage within ±0.25 mm, ±0.5 mm, and ±1.0 mm;
- error by size band, camera distance, view angle, and ring style;
- repeatability across multiple photos of the same ring.

Do not claim jewelry sizing accuracy until held-out physical rings pass a pre-agreed tolerance. Compare against a geometry-based baseline using the existing inner-mask segmentation plus a real reference scale. Keep uncertainty/confidence visible and allow manual correction.

## Recommended staged plan
1. Build a measured pilot dataset of 30–50 distinct rings, 5–10 photos each (all images grouped by ring ID).
2. Verify labels and image quality; start with a simple crop-based regression baseline.
3. Compare against inner-mask geometry, then try transfer learning only if the baseline shows learnable signal.
4. Expand to 100+ distinct rings with broad size/style/camera coverage before considering production use.
5. Keep the bank-card/reference calibration route as a reliable fallback and evaluation comparator.
