# Camera-assisted ring sizing — automatic calibration iteration

## Workflow
1. Download the in-app 36 mm SVG calibration target and print it at Actual Size / 100% (do not fit to page).
2. Place the ring and printed target flat on the same surface.
3. Open the rear camera. Align the ring opening near the centre reticle and keep the calibration target visible beside it.
4. Capture one image. The scanner searches for the target's square outer frame and separate central square fiducial. Their known geometry establishes image pixels per millimetre.
5. The scanner attempts inner-circle edge detection around the image centre automatically. If needed, the user can tap the ring's inner centre to re-run edge detection.
6. The detected inner diameter is passed to the existing ring-size calculator.

## Marker geometry
The target is a 40 mm SVG canvas with a 36 mm outer square frame and an 8 mm central square. Print at 100%. The detector identifies a square connected-component frame plus a compact dark component near its centre. It rejects images where the fiducial pair is not found.

## Measurement and safety limitations
- This is an assisted computer-vision prototype, not a certified instrument and not a full QR/ArUco decoder.
- Automatic calibration is based on the printed target's measured frame in the captured image; print scaling must be correct.
- The ring and marker must be coplanar. Camera tilt, lens distortion, shadows, glare, blur, marker damage, and non-flat surfaces can bias results.
- Inner-circle detection searches around the centre reticle; the ring opening should be aligned there. User can tap another approximate centre if required.
- The current edge detector is heuristic. Its confidence score is a quality indicator, not a statistically calibrated probability.
- Validate against physical ring mandrels and known reference rings across Android camera models before workshop-critical use. Do not treat a low-confidence or visually implausible result as authoritative.

## Privacy and Android
The captured image is processed in the app using Canvas/ImageData and is not uploaded. Camera access requires permission and a supported HTTPS/Capacitor WebView environment. Physical Android testing is still required.
