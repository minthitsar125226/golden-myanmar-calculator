# Camera-assisted ring sizing — marker-optional workflow

## User workflow
1. Open the rear camera and place the ring and a standard bank card flat on the same surface.
2. Capture the photo with both objects visible. A printed calibration target remains available as an optional higher-contrast reference.
3. If the printed target is detected, the app calibrates from its known 36 mm frame automatically.
4. Otherwise, tap the two opposite ends of the bank card's 85.6 mm short/long edge (use the same straight edge consistently; keep the card and ring coplanar). The distance between taps establishes pixels per millimetre.
5. Tap the centre of the ring opening. The existing radial edge detector searches for the inner boundary around that point. The user can retap to reposition and manually adjust the detected radius.
6. The measured diameter is passed to the ring-size calculator.

## Important physical limitation
A camera image without any object of known physical size cannot reveal absolute millimetres from a single monocular image. The marker is therefore optional, not eliminated as a calibration concept: a common bank card can replace the printed target. If neither a known-size reference nor a separately calibrated physical display gauge is available, the app must not claim an exact mm measurement.

## Accuracy limitations
- The bank-card reference uses the standard ID-1 card width of 85.60 mm. It must be a standard-size card, visible edge-to-edge, and on the same plane as the ring.
- Camera tilt, perspective, lens distortion, card/ring height differences, shadows, glare, blur, and inaccurate tap positions affect the scale.
- The current inner-edge detector is a heuristic radial contrast search around a user-selected centre, not a trained AI segmentation model. Gold reflections and ring design can still confuse it.
- The confidence score is a quality indicator, not a statistically calibrated probability.
- Validate against physical ring mandrels and known reference rings across Android camera models before workshop-critical use. Treat low-confidence or visually implausible results as non-authoritative.

## Privacy and Android
Captured images are processed locally in the app using Canvas/ImageData and are not uploaded. Camera access requires permission and a supported HTTPS/Capacitor WebView environment. Physical Android testing is required.
