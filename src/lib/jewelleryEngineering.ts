/**
 * Jewellery workshop geometry and material estimation.
 *
 * All dimensions are millimetres; density is grams per cubic centimetre.
 * Results are theoretical estimates and exclude losses unless the user enters
 * explicit allowances. Alloy density must be supplied by the user/workshop.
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

/**
 * Estimate ring blank length along the strip's neutral axis:
 * circumference = π × (inner diameter + strip thickness).
 * Add explicit joint and process allowances; no hidden shrinkage factor.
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

/**
 * Theoretical mass of a rectangular strip.
 * mm³ / 1000 = cm³; mass = volume × density.
 */
export function calculateStripMass(input: StripMassInput): {
  volumeCm3: number;
  massGrams: number;
} {
  positive('lengthMm', input.lengthMm);
  positive('widthMm', input.widthMm);
  positive('thicknessMm', input.thicknessMm);
  positive('densityGPerCm3', input.densityGPerCm3);

  const volumeCm3 =
    (input.lengthMm * input.widthMm * input.thicknessMm) / 1000;
  return {
    volumeCm3,
    massGrams: volumeCm3 * input.densityGPerCm3,
  };
}
