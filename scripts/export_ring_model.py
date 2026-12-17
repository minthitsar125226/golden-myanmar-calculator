#!/usr/bin/env python3
"""Download the trained Ring RF-DETR checkpoint and export mobile artifacts.

Required environment:
  ROBOFLOW_API_KEY

Outputs:
  artifacts/ring-detector/*.tflite
  artifacts/ring-detector/*.tflite.rfdetr.json
  artifacts/ring-detector/*.onnx
  artifacts/ring-detector/export-metadata.json

The exported graphs are smoke-tested with their native runtimes. This verifies
that each graph can be loaded and invoked; it does not replace accuracy
comparison against the PyTorch model or physical Android-device testing.
"""
from __future__ import annotations

import hashlib
import importlib
import json
import os
import shutil
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
from roboflow import Roboflow
from rfdetr import RFDETRSmall

WORKSPACE = "goldsmithsmyanmar"
PROJECT = "ring-detection-qv7w2-kowhc"
VERSION = 2
MODEL_SLUG = "ring-detection-qv7w2-kowhc-2-rfdetr-small-t1"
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


def _numpy_dtype(onnx_type: str) -> np.dtype[Any]:
    mapping = {
        "tensor(float)": np.float32,
        "tensor(float16)": np.float16,
        "tensor(double)": np.float64,
        "tensor(int64)": np.int64,
        "tensor(int32)": np.int32,
        "tensor(uint8)": np.uint8,
        "tensor(int8)": np.int8,
        "tensor(bool)": np.bool_,
    }
    try:
        return np.dtype(mapping[onnx_type])
    except KeyError as exc:
        raise RuntimeError(f"Unsupported ONNX input type: {onnx_type}") from exc


def smoke_test_onnx(path: Path) -> dict[str, Any]:
    """Load and execute an ONNX graph using ONNX Runtime, not RFDETRInference."""
    session = ort.InferenceSession(
        str(path),
        providers=["CPUExecutionProvider"],
    )
    inputs = session.get_inputs()
    if len(inputs) != 1:
        raise RuntimeError(
            f"Expected one ONNX input in {path.name}; found {len(inputs)}."
        )

    input_meta = inputs[0]
    shape = [
        int(dimension) if isinstance(dimension, int) and dimension > 0 else 1
        for dimension in input_meta.shape
    ]
    sample = np.zeros(shape, dtype=_numpy_dtype(input_meta.type))
    outputs = session.run(None, {input_meta.name: sample})
    if not outputs:
        raise RuntimeError(f"ONNX model produced no outputs: {path.name}")
    for index, output in enumerate(outputs):
        if not np.isfinite(np.asarray(output)).all():
            raise RuntimeError(
                f"ONNX output {index} contains NaN/Inf: {path.name}"
            )

    return {
        "runtime": "onnxruntime",
        "load_and_inference": "passed",
        "input_shape": shape,
        "output_count": len(outputs),
        "output_shapes": [list(np.asarray(output).shape) for output in outputs],
    }


def _load_tflite_interpreter() -> Any:
    """Use LiteRT first, then compatible TFLite interpreter fallbacks."""
    candidates = (
        ("ai_edge_litert.interpreter", "Interpreter"),
        ("tflite_runtime.interpreter", "Interpreter"),
        ("tensorflow.lite", "Interpreter"),
    )
    for module_name, attribute in candidates:
        try:
            module = importlib.import_module(module_name)
            return getattr(module, attribute)
        except (ImportError, AttributeError):
            continue
    raise RuntimeError(
        "No TFLite interpreter found. Install ai-edge-litert, "
        "tflite-runtime, or tensorflow."
    )


def smoke_test_tflite(path: Path) -> dict[str, Any]:
    """Load and invoke the TFLite graph through the LiteRT/TFLite interpreter."""
    sidecar = Path(f"{path}.rfdetr.json")
    if not sidecar.is_file() or sidecar.stat().st_size == 0:
        raise RuntimeError(
            f"Missing RF-DETR inference metadata sidecar for {path.name}: "
            f"{sidecar.name}"
        )

    interpreter_class = _load_tflite_interpreter()
    interpreter = interpreter_class(model_path=str(path), num_threads=2)
    interpreter.allocate_tensors()

    inputs = interpreter.get_input_details()
    if len(inputs) != 1:
        raise RuntimeError(
            f"Expected one TFLite input in {path.name}; found {len(inputs)}."
        )

    input_detail = inputs[0]
    input_shape = [int(dimension) for dimension in input_detail["shape"]]
    sample = np.zeros(input_shape, dtype=input_detail["dtype"])
    interpreter.set_tensor(input_detail["index"], sample)
    interpreter.invoke()

    outputs = interpreter.get_output_details()
    if not outputs:
        raise RuntimeError(f"TFLite model produced no outputs: {path.name}")

    output_shapes = []
    for output in outputs:
        value = interpreter.get_tensor(output["index"])
        if not np.isfinite(np.asarray(value)).all():
            raise RuntimeError(
                f"TFLite output {output['index']} contains NaN/Inf: {path.name}"
            )
        output_shapes.append(list(np.asarray(value).shape))

    return {
        "runtime": "litert_tflite_interpreter",
        "load_and_inference": "passed",
        "metadata_sidecar": sidecar.name,
        "input_shape": input_shape,
        "output_count": len(outputs),
        "output_shapes": output_shapes,
    }


def main() -> None:
    api_key = os.environ.get("ROBOFLOW_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("Missing ROBOFLOW_API_KEY GitHub Actions secret.")

    shutil.rmtree(WORK_DIR, ignore_errors=True)
    shutil.rmtree(OUTPUT_DIR, ignore_errors=True)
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

    # ONNX is retained as a portable reference artifact.
    detector.export(format="onnx", output_dir=str(OUTPUT_DIR))

    # FP16 TFLite is the initial Android candidate.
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

    # Test each graph with its own runtime. RFDETRInference is intentionally not
    # used here: it requires RF-DETR metadata and is not a generic graph loader.
    smoke_results: dict[str, Any] = {}
    for artifact in onnx_files:
        smoke_results[artifact.name] = smoke_test_onnx(artifact)
    for artifact in tflite_files:
        smoke_results[artifact.name] = smoke_test_tflite(artifact)

    artifact_files = [
        *onnx_files,
        *tflite_files,
        *(Path(f"{path}.rfdetr.json") for path in tflite_files),
    ]
    missing = [path.name for path in artifact_files if not path.is_file()]
    if missing:
        raise RuntimeError(f"Expected export files are missing: {missing}")

    metadata = {
        "workspace": WORKSPACE,
        "project": PROJECT,
        "version": VERSION,
        "model_id": str(trained.model_id),
        "model_type": "rfdetr-small",
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "roboflow_training_metrics": {
            "map50": 0.9734,
            "precision": 0.984,
            "recall": 0.955,
            "f1": 0.969,
            "source": "Roboflow trained model metadata for version 2; not an independent Android-device evaluation.",
        },
        "artifacts": [
            {
                "file": path.name,
                "size_bytes": path.stat().st_size,
                "sha256": sha256(path),
            }
            for path in artifact_files
        ],
        "runtime_smoke_test": smoke_results,
        "note": (
            "Runtime smoke tests confirm graph loading and invocation only. "
            "The FP16 TFLite file is a candidate artifact, not yet validated "
            "for detection parity or performance on a physical Android device."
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
