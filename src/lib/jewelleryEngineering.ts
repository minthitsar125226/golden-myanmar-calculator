/**
 * Jewellery workshop geometry and material estimation.
 * Dimensions: millimetres. Density: grams per cubic centimetre.
 * All outputs are theoretical and exclude unentered process losses.
 */

export interface RingStripInput {
  innerDiameterMm: number;
  thicknessMm: number;
  jointAllowanceMm?: number;
  processAllowanceMm?: number;
}
export interface StripMassInput {
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  densityGPerCm3: number;
}
export interface WireMassInput {
  diameterMm: number;
  lengthMm: number;
  densityGPerCm3: number;
}
export interface HollowTubeMassInput {
  outerDiameterMm: number;
  innerDiameterMm: number;
  lengthMm: number;
  densityGPerCm3: number;
}
export interface MaterialEstimate {
  volumeCm3: number;
  massGrams: number;
}

function positive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite number greater than zero`);
  }
}
function nonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
}
function materialEstimate(volumeMm3: number, density: number): MaterialEstimate {
  const volumeCm3 = volumeMm3 / 1000;
  return { volumeCm3, massGrams: volumeCm3 * density };
}

/**
 * Neutral-axis estimate:
 * blank = π × (inner diameter + strip thickness) + allowances.
 */
export function calculateRingStripLength(input: RingStripInput): number {
  positive('innerDiameterMm', input.innerDiameterMm);
  positive('thicknessMm', input.thicknessMm);
  const joint = input.jointAllowanceMm ?? 0;
  const process = input.processAllowanceMm ?? 0;
  nonNegative('jointAllowanceMm', joint);
  nonNegative('processAllowanceMm', process);
  return Math.PI * (input.innerDiameterMm + input.thicknessMm) + joint + process;
}

/** Rectangular sheet/strip: volume = length × width × thickness. */
export function calculateStripMass(input: StripMassInput): MaterialEstimate {
  positive('lengthMm', input.lengthMm);
  positive('widthMm', input.widthMm);
  positive('thicknessMm', input.thicknessMm);
  positive('densityGPerCm3', input.densityGPerCm3);
  return materialEstimate(
    input.lengthMm * input.widthMm * input.thicknessMm,
    input.densityGPerCm3,
  );
}

/** Solid round wire: volume = π × diameter² ÷ 4 × length. */
export function calculateWireMass(input: WireMassInput): MaterialEstimate {
  positive('diameterMm', input.diameterMm);
  positive('lengthMm', input.lengthMm);
  positive('densityGPerCm3', input.densityGPerCm3);
  const crossSectionAreaMm2 = (Math.PI * input.diameterMm ** 2) / 4;
  return materialEstimate(crossSectionAreaMm2 * input.lengthMm, input.densityGPerCm3);
}

/**
 * Hollow cylindrical tube:
 * volume = π × (outer diameter² - inner diameter²) ÷ 4 × length.
 */
export function calculateHollowTubeMass(input: HollowTubeMassInput): MaterialEstimate {
  positive('outerDiameterMm', input.outerDiameterMm);
  positive('innerDiameterMm', input.innerDiameterMm);
  positive('lengthMm', input.lengthMm);
  positive('densityGPerCm3', input.densityGPerCm3);
  if (input.innerDiameterMm >= input.outerDiameterMm) {
    throw new RangeError('innerDiameterMm must be smaller than outerDiameterMm');
  }
  const crossSectionAreaMm2 =
    (Math.PI * (input.outerDiameterMm ** 2 - input.innerDiameterMm ** 2)) / 4;
  return materialEstimate(crossSectionAreaMm2 * input.lengthMm, input.densityGPerCm3);
}
