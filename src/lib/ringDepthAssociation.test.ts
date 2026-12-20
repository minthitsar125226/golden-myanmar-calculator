import { describe, expect, it } from "vitest";
import { estimateDepthInDetection, RingDepthMedianFilter } from "./ringDepthAssociation";

describe("estimateDepthInDetection", () => {
  it("returns the median depth inside the detection box", () => {
    const result = estimateDepthInDetection(
      { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
      Array(64).fill(1200), 8, 8, 90,
    );
    expect(result.status).toBe("ESTIMATE_AVAILABLE");
    expect(result.distanceMm).toBe(1200);
  });

  it("ignores zero and out-of-range depth samples", () => {
    const grid = Array(64).fill(0);
    grid[18] = 1000; grid[19] = 1100; grid[26] = 900; grid[27] = 9000;
    const result = estimateDepthInDetection(
      { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }, grid, 8, 8, 50,
    );
    expect(result.status).toBe("ESTIMATE_AVAILABLE");
    expect(result.distanceMm).toBe(1050);
  });

  it("does not produce a distance when the box has too few valid samples", () => {
    const result = estimateDepthInDetection(
      { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
      Array(64).fill(0), 8, 8, 0,
    );
    expect(result.distanceMm).toBeNull();
    expect(result.status).toBe("INSUFFICIENT_DEPTH");
  });

  it("rejects malformed grid dimensions and bounding boxes", () => {
    expect(estimateDepthInDetection({ x: 0, y: 0, width: 1, height: 1 }, [1], 8, 8).status).toBe("INVALID_INPUT");
    expect(estimateDepthInDetection({ x: 0, y: 0, width: 0, height: 1 }, Array(64).fill(1000), 8, 8).status).toBe("INVALID_INPUT");
  });
});

describe("RingDepthMedianFilter", () => {
  it("smooths valid measurements and rejects isolated jumps", () => {
    const filter = new RingDepthMedianFilter(5);
    expect(filter.push(1000)).toBe(1000);
    expect(filter.push(1020)).toBe(1010);
    expect(filter.push(5000)).toBe(1010);
    expect(filter.push(990)).toBe(1000);
  });

  it("does not add invalid samples to its history", () => {
    const filter = new RingDepthMedianFilter();
    expect(filter.push(null)).toBeNull();
    expect(filter.push(750)).toBe(750);
    expect(filter.push(Number.NaN)).toBe(750);
  });
});
