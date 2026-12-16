#!/usr/bin/env python3
"""Download the trained Ring RF-DETR checkpoint and export mobile artifacts.

Required environment:
  ROBOFLOW_API_KEY

Outputs:
  artifacts/ring-detector/rfdetr-small_fp16.tflite (name may vary by RF-DETR release)
  artifacts/ring-detector/*.onnx
  artifacts/ring-detector/export-metadata.json
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
from pathlib import Path

from PIL import Image
from roboflow import Roboflow
from rfdetr import RFDETRInference, RFDETRSmall

WORKSPACE = "goldsmithsmyanmar"
PROJECT = "ring-detection-qv7w2-kowhc"
VERSION = 1
MODEL_SLUG = "ring-detection-qv7w2-kowhc-1-rfdetr-small-t1"
CONFIDENCE_THRESHOLD = 0.39

ROOT = Path(__file__).resolve().parents[1]
WORK_DIR = ROOT / ".model-export-work"
OUTPUT_DIR = ROOT / "artifacts" / "ring-detector"
CHECKPOINT_DIR = WORK_DIR / "checkpoint"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    api_key = os.environ.get("ROBOFLOW_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("Missing ROBOFLOW_API_KEY GitHub Actions secret.")

    shutil.rmtree(WORK_DIR, ignore_errors=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)

    rf = Roboflow(api_key=api_key)
    project = rf.workspace(WORKSPACE).project(PROJECT)
    version = project.version(VERSION)
    models = version.models()
    trained = next(
        (item for item in models if str(item.model_id).endswith(MODEL_SLUG)),
        None,
    )
    if trained is None:
        found = [str(item.model_id) for item in models]
        raise RuntimeError(f"Expected trained model was not found. Available: {found}")

    checkpoint_path = Path(trained.download(format="pt", location=str(CHECKPOINT_DIR)))
    if not checkpoint_path.is_file() or checkpoint_path.stat().st_size == 0:
        raise RuntimeError("Roboflow returned an empty or missing checkpoint.")

    detector = RFDETRSmall(pretrain_weights=str(checkpoint_path))

    # Keep ONNX as a portable reference artifact for conversion/debugging.
    detector.export(format="onnx", output_dir=str(OUTPUT_DIR))

    # FP16 TFLite is the initial Android candidate. The export is verified
    # by loading it through RFDETRInference and executing a local smoke image.
    detector.export(
        format="tflite",
        quantization="fp16",
        output_dir=str(OUTPUT_DIR),
    )

    tflite_files = sorted(OUTPUT_DIR.glob("*.tflite"))
    onnx_files = sorted(OUTPUT_DIR.glob("*.onnx"))
    if not tflite_files:
        raise RuntimeError("RF-DETR export completed without producing a .tflite file.")
    if not onnx_files:
        raise RuntimeError("RF-DETR export completed without producing an .onnx file.")

    smoke_image = WORK_DIR / "smoke-test.jpg"
    Image.new("RGB", (640, 640), (245, 245, 245)).save(smoke_image, quality=90)

    smoke_results = {}
    for artifact in [*onnx_files, *tflite_files]:
        runtime_model = RFDETRInference(str(artifact))
        detections = runtime_model.predict(
            str(smoke_image),
            threshold=CONFIDENCE_THRESHOLD,
        )
        smoke_results[artifact.name] = {
            "load_and_inference": "passed",
            "detections_on_blank_smoke_image": len(detections),
        }

    metadata = {
        "workspace": WORKSPACE,
        "project": PROJECT,
        "version": VERSION,
        "model_id": str(trained.model_id),
        "model_type": "rfdetr-small",
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "test_evaluation": {
            "images": 49,
            "map50": 0.988278,
            "map50_95": 0.970691,
            "precision": 0.964,
            "recall": 0.981,
            "f1": 0.972,
            "median_latency_ms": 16.98,
        },
        "artifacts": [
            {
                "file": path.name,
                "size_bytes": path.stat().st_size,
                "sha256": sha256(path),
            }
            for path in [*onnx_files, *tflite_files]
        ],
        "runtime_smoke_test": smoke_results,
        "note": (
            "FP16 TFLite is a candidate artifact, not yet validated on a physical "
            "Android device. RF-DETR LiteRT/TFLite runtime compatibility and "
            "device performance still require on-device testing."
        ),
    }
    (OUTPUT_DIR / "export-metadata.json").write_text(
        json.dumps(metadata, indent=2),
        encoding="utf-8",
    )

    # Never upload the original training checkpoint as a workflow artifact.
    shutil.rmtree(CHECKPOINT_DIR, ignore_errors=True)
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
