# Android Native Ring Detection

## Implementation status

The feature branch now contains a Capacitor native plugin backed by
TensorFlow Lite 2.17.0. The model weights are intentionally not committed.

## Install the model on an Android test device

Copy the verified file
`rfdetr-small_gs_patched_fp16.tflite` into:

`<Context.getFilesDir()>/ring-detector/rfdetr-small_gs_patched_fp16.tflite`

The native runtime rejects a missing file, incorrect size, or SHA-256 mismatch.

- Expected size: `58,515,100` bytes
- Expected SHA-256:
  `e4b7551050591d3fdda285a916db62c83295114e8c1d5f52632e488e8e00f3b7`

## JavaScript API

```ts
import { RingDetection } from "@/lib/ringDetection";

const status = await RingDetection.getStatus();
await RingDetection.loadModel();
const result = await RingDetection.detectImage(imageElement, 0.39);
```

The bridge preprocesses to 512x512 RGB NHWC FLOAT32 using ImageNet
normalization. Native decoding reads logits at output 0 and normalized
cxcywh boxes at output 1, applies foreground softmax, a 0.39 confidence
threshold and class-agnostic NMS at IoU 0.50.

## Validation gate

The exported sidecar reports contradictory NCHW/NHWC shape metadata, while
the TFLite interpreter smoke test reports NHWC [1,512,512,3]. This runtime
uses the observed tensor shape. The current black-edge fit preprocessing
matches the dataset's resize convention, but still requires parity comparison
against the official RF-DETR preprocessing on a labeled validation set.

The uploaded ZIP had a damaged patched ONNX member. The FP16 TFLite candidate
has a matching SHA-256 in export metadata, but prediction parity, Android
hardware performance and end-to-end APK behavior have not yet been validated.
Do not label this implementation production-validated until those tests pass.
