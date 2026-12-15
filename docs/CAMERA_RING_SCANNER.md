# Camera-assisted ring sizing — marker-optional workflow

## User workflow
1. Open the rear camera and place the ring and a standard bank card flat on the same surface.
2. Capture the photo. The live view includes a resizable circular guide to help position the ring; the guide is visual assistance and is not itself a physical scale. A printed calibration target remains optional.
3. If the printed target is detected, the app calibrates from its known 36 mm frame automatically.
4. Otherwise, tap the two opposite ends of the bank card's 85.6 mm long edge (use the same straight edge consistently; keep the card and ring coplanar). The distance between taps establishes pixels per millimetre.
5. The app first attempts to find the inner boundary around the image centre. Tap the centre of the ring opening to reposition the search. The radial edge detector now uses 96 angular samples, robust median/mean contrast, angular support, and radius-neighbour smoothing to reduce false edges from isolated gold reflections. The user can retap and manually adjust the detected radius.
6. The measured diameter is passed to the ring-size calculator.

## Markerless scanning and scale
- The scanner can now attempt to detect and display the ring opening even before a physical scale reference is selected.
- The live camera circle is resizable for visual alignment only; its screen pixels do not represent camera-image millimetres.
- After the ring edge is found, select bank-card calibration and tap the two ends of the card's 85.6 mm edge. The existing ring detection remains available after scale calibration.
- If a printed marker is present, it is still auto-detected as an optional calibration method.

## Important physical limitation
A camera image without any object of known physical size cannot reveal absolute millimetres from a single monocular image. The marker is therefore optional, not eliminated as a calibration concept: a common bank card can replace the printed target. If neither a known-size reference nor a separately calibrated physical display gauge is available, the app must not claim an exact mm measurement.

## Accuracy limitations
- The bank-card reference uses the standard ID-1 card width of 85.60 mm. It must be a standard-size card, visible edge-to-edge, and on the same plane as the ring.
- Camera tilt, perspective, lens distortion, card/ring height differences, shadows, glare, blur, and inaccurate tap positions affect the scale.
- The inner-edge detector is still a classical computer-vision heuristic, not a trained AI segmentation model. The more robust radial scoring reduces some reflection-related false edges but gold reflections, ring design, shadows and off-centre taps can still confuse it.
- The confidence score is a quality indicator, not a statistically calibrated probability.
- Validate against physical ring mandrels and known reference rings across Android camera models before workshop-critical use. Treat low-confidence or visually implausible results as non-authoritative.

## Privacy and Android
Captured images are processed locally in the app using Canvas/ImageData and are not uploaded. Camera access requires permission and a supported HTTPS/Capacitor WebView environment. Physical Android testing is required.
