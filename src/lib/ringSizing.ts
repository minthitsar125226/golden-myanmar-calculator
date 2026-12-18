/**
 * Provisional project ring-size calibration.
 * Anchor: user-measured Size 15 = 17.89 mm; step = 1/3 mm per size.
 * This is not an authoritative universal Myanmar sizing standard.
 */
export const MYANMAR_RING_SIZE_ANCHOR = { size: 15, diameterMm: 17.89 } as const;
export const MYANMAR_RING_SIZE_MIN = 1;
export const MYANMAR_RING_SIZE_MAX = 27;
export const MYANMAR_RING_SIZE_STEP_MM = 1 / 3;

export interface MyanmarRingSize {
  size: number;
  diameterMm: number;
  circumferenceMm: number;
}

export function getMyanmarRingSizeTable(): MyanmarRingSize[] {
  return Array.from(
    { length: MYANMAR_RING_SIZE_MAX - MYANMAR_RING_SIZE_MIN + 1 },
    (_, index) => {
      const size = MYANMAR_RING_SIZE_MIN + index;
      const diameterMm =
        MYANMAR_RING_SIZE_ANCHOR.diameterMm +
        (size - MYANMAR_RING_SIZE_ANCHOR.size) * MYANMAR_RING_SIZE_STEP_MM;
      return {
        size,
        diameterMm,
        circumferenceMm: Math.PI * diameterMm,
      };
    },
  );
}

export function getClosestMyanmarRingSize(diameterMm: number): MyanmarRingSize {
  const table = getMyanmarRingSizeTable();
  return table.reduce((closest, current) =>
    Math.abs(current.diameterMm - diameterMm) <
    Math.abs(closest.diameterMm - diameterMm)
      ? current
      : closest,
  );
}
