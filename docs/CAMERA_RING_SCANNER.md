# Camera-assisted ring sizing

## Current implementation

The Ring Sizing screen includes a camera-assisted scanner:
1. Requests the rear-facing camera with `getUserMedia`.
2. Captures a still image locally in the browser; no image is uploaded to a server.
3. The user taps the approximate centre of the ring's inner opening.
4. A radial image-gradient scan searches for a circular edge around that centre.
5. The user supplies the pixel width of a standard ID-1 bank card (85.6 mm) photographed in the same plane as the ring. The scanner uses that reference to convert image pixels to millimetres.
6. The resulting diameter is passed into the existing ring-size calculation.

If automatic edge detection cannot find a sufficiently strong edge, a manual radius adjustment is available.

## Accuracy and limitations

This is an assisted prototype, not a certified measuring instrument and not a QR/ArUco marker reader. It does not yet automatically detect the ring centre, bank-card boundary, or perspective distortion. The user must select the ring centre and enter the reference card width in pixels. The radial-gradient heuristic can select a reflection, shadow, outer edge, or another strong circular boundary. The camera image must be sharp, the ring opening visible, and the card and ring coplanar.

For production use, validate against physical ring mandrels across multiple Android camera models and ring finishes. A later iteration should use a printed fiducial calibration target, automatic marker detection, perspective rectification, robust circle/ellipse fitting, confidence thresholds, and a reject/re-capture path. Do not treat a low-confidence scan as a final workshop measurement.

## Privacy and permissions

The scanner uses the browser camera permission and processes the captured image on-device. The camera stream is stopped after capture and on component cleanup. The image remains in local browser memory and is not uploaded.

## Android

The app is served through the Capacitor HTTPS scheme. Camera availability depends on Android WebView camera permission handling and the user granting camera access. Verify on physical Android devices; browser/jsdom tests cannot validate device camera permission behavior.
