# Camera-assisted ring sizing — marker-optional workflow

## User workflow
1. Open the rear camera. The live view shows a resizable circular guide; align the ring opening with it and capture.
2. The app attempts to find the inner boundary near the image centre. Tap the centre of the ring opening to reposition the search. The radial edge detector uses 96 angular samples, robust median/mean contrast, angular support, and radius-neighbour smoothing to reduce false edges from isolated gold reflections.
3. If a printed marker is visible, the app can calibrate automatically from its known 36 mm frame. Printing is not required.
4. For markerless millimetre measurement, choose bank-card calibration and tap the two opposite ends of the card's 85.6 mm long edge. Keep the card and ring coplanar. The ring edge remains selected after scale calibration.
5. Retap the ring centre to refine the detected boundary. Manual radius adjustment is available after scale calibration.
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
