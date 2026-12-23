#!/usr/bin/env python3
"""Validate the ring inner-diameter ground-truth CSV before training.

Usage:
  python tools/scale_model/validate_ring_dataset.py docs/scale-model/ring-diameter-dataset-template.csv
  python tools/scale_model/validate_ring_dataset.py path/to/manifest.csv --check-images

This uses only Python's standard library. It does not train a model.
"""
from __future__ import annotations

import argparse
import csv
import math
import sys
from collections import defaultdict
from pathlib import Path

REQUIRED = {
    "image_path", "ring_id", "inner_diameter_mm", "measurement_method",
    "measurement_resolution_mm", "split",
}
VALID_SPLITS = {"train", "valid", "test"}


def number(value: str, field: str, row_num: int, errors: list[str]) -> float | None:
    try:
        result = float(value)
        if not math.isfinite(result):
            raise ValueError("not finite")
        return result
    except (TypeError, ValueError):
        errors.append(f"row {row_num}: {field} must be a finite number, got {value!r}")
        return None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--check-images", action="store_true", help="check image paths relative to manifest directory")
    parser.add_argument("--min-mm", type=float, default=8.0)
    parser.add_argument("--max-mm", type=float, default=35.0)
    args = parser.parse_args()

    errors: list[str] = []
    warnings: list[str] = []
    rows: list[dict[str, str]] = []

    try:
        with args.manifest.open("r", newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            headers = set(reader.fieldnames or [])
            missing = REQUIRED - headers
            if missing:
                errors.append("missing required columns: " + ", ".join(sorted(missing)))
            for row in reader:
                rows.append({k: (v or "").strip() for k, v in row.items() if k})
    except OSError as exc:
        print(f"ERROR: cannot read manifest: {exc}")
        return 2

    image_paths: set[str] = set()
    ring_splits: dict[str, set[str]] = defaultdict(set)
    rings: dict[str, list[float]] = defaultdict(list)
    split_counts: dict[str, int] = defaultdict(int)

    for row_num, row in enumerate(rows, start=2):
        image = row.get("image_path", "")
        ring_id = row.get("ring_id", "")
        split = row.get("split", "").lower()
        if not image:
            errors.append(f"row {row_num}: image_path is empty")
        elif image in image_paths:
            errors.append(f"row {row_num}: duplicate image_path {image!r}")
        image_paths.add(image)

        if not ring_id:
            errors.append(f"row {row_num}: ring_id is empty")
        if split not in VALID_SPLITS:
            errors.append(f"row {row_num}: split must be one of {sorted(VALID_SPLITS)}, got {split!r}")
        elif ring_id:
            ring_splits[ring_id].add(split)
            split_counts[split] += 1

        diameter = number(row.get("inner_diameter_mm", ""), "inner_diameter_mm", row_num, errors)
        if diameter is not None:
            if not args.min_mm <= diameter <= args.max_mm:
                errors.append(f"row {row_num}: diameter {diameter:g} mm outside configured range {args.min_mm:g}–{args.max_mm:g} mm")
            if ring_id:
                rings[ring_id].append(diameter)

        resolution = number(row.get("measurement_resolution_mm", ""), "measurement_resolution_mm", row_num, errors)
        if resolution is not None and resolution <= 0:
            errors.append(f"row {row_num}: measurement_resolution_mm must be > 0")

        if not row.get("measurement_method", ""):
            errors.append(f"row {row_num}: measurement_method is empty")

        for axis in ("inner_axis_a_mm", "inner_axis_b_mm"):
            value = row.get(axis, "")
            if value:
                axis_mm = number(value, axis, row_num, errors)
                if axis_mm is not None and not args.min_mm <= axis_mm <= args.max_mm:
                    warnings.append(f"row {row_num}: {axis}={axis_mm:g} mm outside configured range")

        if args.check_images and image:
            image_file = args.manifest.parent / image
            if not image_file.is_file():
                errors.append(f"row {row_num}: image file not found: {image_file}")

    for ring_id, splits in ring_splits.items():
        if len(splits) > 1:
            errors.append(f"ring_id {ring_id!r} appears in multiple splits: {sorted(splits)}")

    inconsistent = {
        ring_id: vals for ring_id, vals in rings.items()
        if vals and max(vals) - min(vals) > 0.15
    }
    for ring_id, vals in inconsistent.items():
        warnings.append(
            f"ring_id {ring_id!r} has inconsistent diameter labels "
            f"(range {min(vals):.3f}–{max(vals):.3f} mm); review measurement protocol"
        )

    print(f"Manifest: {args.manifest}")
    print(f"Images/rows: {len(rows)} | distinct ring IDs: {len(ring_splits)}")
    print("Split rows: " + ", ".join(f"{name}={split_counts[name]}" for name in sorted(VALID_SPLITS)))
    print(f"Errors: {len(errors)} | Warnings: {len(warnings)}")
    for item in errors:
        print("ERROR:", item)
    for item in warnings:
        print("WARNING:", item)

    if not rows:
        print("ERROR: manifest has no data rows (template-only CSV is not a dataset)")
        return 2
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
