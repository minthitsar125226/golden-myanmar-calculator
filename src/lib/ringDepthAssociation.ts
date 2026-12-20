export interface RingDepthBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RingDepthEstimate {
  distanceMm: number | null;
  validSamplePercent: number;
  sampleCount: number;
  validSampleCount: number;
  status: "ESTIMATE_AVAILABLE" | "INSUFFICIENT_DEPTH" | "INVALID_INPUT";
}

/**
 * Associates a normalized camera-image detection box with the paired, evenly
 * sampled ARCore depth grid. This is a coarse diagnostic association only:
 * ARCore image/depth pixel reprojection is not calibrated by this grid.
 */
export function estimateDepthInDetection(
  box: RingDepthBox,
  depthMapMm: number[],
  gridWidth: number,
  gridHeight: number,
  globalValidSamplePercent?: number,
): RingDepthEstimate {
  const invalid: RingDepthEstimate = {
    distanceMm: null, validSamplePercent: 0, sampleCount: 0,
    validSampleCount: 0, status: "INVALID_INPUT",
  };
  if (!box || !Array.isArray(depthMapMm) || !Number.isInteger(gridWidth) ||
      !Number.isInteger(gridHeight) || gridWidth <= 0 || gridHeight <= 0 ||
      depthMapMm.length !== gridWidth * gridHeight ||
      ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
      box.width <= 0 || box.height <= 0) return invalid;
  if (globalValidSamplePercent !== undefined &&
      (!Number.isFinite(globalValidSamplePercent) || globalValidSamplePercent < 0 ||
       globalValidSamplePercent > 100 || globalValidSamplePercent < 5)) {
    return { ...invalid, status: "INSUFFICIENT_DEPTH" };
  }

  const left = Math.max(0, Math.min(1, box.x));
  const top = Math.max(0, Math.min(1, box.y));
  const right = Math.max(0, Math.min(1, box.x + box.width));
  const bottom = Math.max(0, Math.min(1, box.y + box.height));
  if (right <= left || bottom <= top) return invalid;

  // Ignore the outer 10% of the box to reduce background contamination.
  const innerLeft = left + (right - left) * 0.1;
  const innerRight = right - (right - left) * 0.1;
  const innerTop = top + (bottom - top) * 0.1;
  const innerBottom = bottom - (bottom - top) * 0.1;
  const x0 = Math.max(0, Math.floor(innerLeft * gridWidth));
  const x1 = Math.min(gridWidth - 1, Math.ceil(innerRight * gridWidth) - 1);
  const y0 = Math.max(0, Math.floor(innerTop * gridHeight));
  const y1 = Math.min(gridHeight - 1, Math.ceil(innerBottom * gridHeight) - 1);
  const samples: number[] = [];
  let sampleCount = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      sampleCount++;
      const value = depthMapMm[y * gridWidth + x];
      if (Number.isFinite(value) && value >= 50 && value <= 10000) samples.push(value);
    }
  }
  const validSamplePercent = sampleCount ? (samples.length / sampleCount) * 100 : 0;
  if (samples.length < 3 || validSamplePercent < 25) {
    return {
      distanceMm: null, validSamplePercent, sampleCount,
      validSampleCount: samples.length, status: "INSUFFICIENT_DEPTH",
    };
  }
  samples.sort((a, b) => a - b);
  const middle = Math.floor(samples.length / 2);
  const median = samples.length % 2
    ? samples[middle]
    : (samples[middle - 1] + samples[middle]) / 2;
  return {
    distanceMm: median, validSamplePercent, sampleCount,
    validSampleCount: samples.length, status: "ESTIMATE_AVAILABLE",
  };
}

/** Five-frame median filter. Invalid samples never enter the history. */
export class RingDepthMedianFilter {
  private readonly values: number[] = [];
  constructor(private readonly capacity = 5) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error("capacity must be a positive integer");
    }
  }

  push(valueMm: number | null): number | null {
    if (valueMm === null || !Number.isFinite(valueMm) || valueMm < 50 || valueMm > 10000) {
      return this.current();
    }
    const previous = this.current();
    // Reject a single-frame jump over 40% while a stable track exists.
    if (previous !== null && Math.abs(valueMm - previous) > Math.max(500, previous * 0.4)) {
      return previous;
    }
    this.values.push(valueMm);
    if (this.values.length > this.capacity) this.values.shift();
    return this.current();
  }

  current(): number | null {
    if (!this.values.length) return null;
    const sorted = [...this.values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  reset(): void { this.values.length = 0; }
}
