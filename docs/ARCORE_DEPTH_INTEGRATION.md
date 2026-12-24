# ARCore Depth API Integration — Phase 1

## Scope
This phase adds an Android-native capability probe only. It does not yet start an ARCore camera session, acquire a depth image, or calculate ring distance/size.

## Changes
- Adds Google ARCore SDK dependency (com.google.ar:core:1.49.0) to the Android app.
- Registers a Capacitor native plugin named ArCoreDepth.
- Adds checkDepthSupport(), which checks camera permission, ARCore availability, and whether the device supports Config.DepthMode.AUTOMATIC.
- Adds a TypeScript wrapper at src/lib/arCoreDepth.ts; browser and non-Android builds report that native Android is required.

## Why this is staged
The current app camera runs in the Capacitor WebView. ARCore controls its own camera session, so depth capture needs a deliberate native camera lifecycle and image handoff; blindly starting a second camera can conflict with the existing scanner. This probe lets us identify supported phones before implementing that session.

## Next implementation phase
1. Add a native ARCore session lifecycle with permission/install handling and lifecycle cleanup.
2. Acquire ARCore depth frames only when tracking is valid; use raw/automatic depth API as appropriate.
3. Return depth image metadata and robust ROI depth statistics to JS (avoid passing huge uncompressed buffers on every frame).
4. Add an experimental scanner screen that pairs the native depth output with existing ring detector/inner-ring segmentation outputs.
5. Preserve current reference-scale measurement as fallback; never present unvalidated depth as exact ring size.
6. Build APK and test on a physical ARCore-supported Android phone, measuring lens-plane-to-ring distance at multiple known distances.

## Verification status
- Source committed to feature/ring-metric-depth-estimation.
- Not built or run in this environment yet.
- Device compatibility and depth output remain unverified.
