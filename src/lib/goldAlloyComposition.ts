import { fromTotalPoints, toTotalPoints, type GoldWeight, type GramStandard } from './goldUtils';

export interface GoldAlloyCompositionInput {
  goldWeight: GoldWeight;
  goldPurityPae: number;
  copperGrams: number;
  silverGrams: number;
  gramStandard: GramStandard;
}
export interface GoldAlloyCompositionResult {
  goldMassGrams: number;
  fineGoldGrams: number;
  copperGrams: number;
  silverGrams: number;
  totalMassGrams: number;
  finalPurityPae: number;
  finalKarat: number;
  copperPercent: number;
  silverPercent: number;
  goldPercent: number;
  totalWeight: GoldWeight;
  copperToSilverRatio: number | null;
  colorTendency: 'ကြေးနီသက်ရောက်မှု ပိုများ' | 'ငွေသက်ရောက်မှု ပိုများ' | 'ကြေးနီနှင့် ငွေ သက်ရောက်မှု နီးစပ်';
}
function nonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${name} must be finite and non-negative`);
}
function positive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be finite and positive`);
}
const GRAMS_PER_KYAT: Record<GramStandard, number> = { old: 16.606, new: 16.329 };

/**
 * Mass balance for a gold-copper-silver ternary alloy.
 * Copper and silver are treated as zero-gold additions; purity is calculated
 * from fine-gold mass divided by total mass. This does not predict phase,
 * exact color, hardness, ductility, melting range, or casting behavior.
 */
export function calculateGoldCopperSilverAlloy(input: GoldAlloyCompositionInput): GoldAlloyCompositionResult {
  const points = toTotalPoints(input.goldWeight);
  positive('goldWeight points', points);
  if (!Number.isFinite(input.goldPurityPae) || input.goldPurityPae <= 0 || input.goldPurityPae > 16) {
    throw new RangeError('goldPurityPae must be greater than 0 and at most 16');
  }
  nonNegative('copperGrams', input.copperGrams);
  nonNegative('silverGrams', input.silverGrams);
  const goldMassGrams = points / 1280 * GRAMS_PER_KYAT[input.gramStandard];
  const fineGoldGrams = goldMassGrams * input.goldPurityPae / 16;
  const totalMassGrams = goldMassGrams + input.copperGrams + input.silverGrams;
  positive('totalMassGrams', totalMassGrams);
  const totalWeight = fromTotalPoints(totalMassGrams / GRAMS_PER_KYAT[input.gramStandard] * 1280);
  const copperPercent = input.copperGrams / totalMassGrams * 100;
  const silverPercent = input.silverGrams / totalMassGrams * 100;
  const goldPercent = goldMassGrams / totalMassGrams * 100;
  const colorTendency = input.copperGrams > input.silverGrams
    ? 'ကြေးနီသက်ရောက်မှု ပိုများ'
    : input.silverGrams > input.copperGrams
      ? 'ငွေသက်ရောက်မှု ပိုများ'
      : 'ကြေးနီနှင့် ငွေ သက်ရောက်မှု နီးစပ်';
  return {
    goldMassGrams, fineGoldGrams, copperGrams: input.copperGrams, silverGrams: input.silverGrams,
    totalMassGrams, finalPurityPae: fineGoldGrams / totalMassGrams * 16,
    finalKarat: fineGoldGrams / totalMassGrams * 24,
    copperPercent, silverPercent, goldPercent, totalWeight,
    copperToSilverRatio: input.silverGrams === 0 ? (input.copperGrams === 0 ? null : Infinity) : input.copperGrams / input.silverGrams,
    colorTendency,
  };
}

export interface RequiredCopperSilverInput {
  goldMassGrams: number;
  currentPurityPae: number;
  targetPurityPae: number;
  copperSharePercent: number;
}
export interface RequiredCopperSilverResult {
  totalAdditionGrams: number;
  copperGrams: number;
  silverGrams: number;
  finalMassGrams: number;
  fineGoldGrams: number;
  targetPurityPae: number;
}

/**
 * Calculates a zero-gold copper/silver addition by mass balance.
 * The copper share is a user-selected recipe ratio, not a universal alloy standard.
 */
export function calculateRequiredCopperSilver(input: RequiredCopperSilverInput): RequiredCopperSilverResult {
  positive('goldMassGrams', input.goldMassGrams);
  if (!Number.isFinite(input.currentPurityPae) || input.currentPurityPae <= 0 || input.currentPurityPae > 16) {
    throw new RangeError('currentPurityPae must be greater than 0 and at most 16');
  }
  if (!Number.isFinite(input.targetPurityPae) || input.targetPurityPae <= 0 || input.targetPurityPae > 16) {
    throw new RangeError('targetPurityPae must be greater than 0 and at most 16');
  }
  if (input.targetPurityPae > input.currentPurityPae) {
    throw new RangeError('target purity cannot exceed current purity when adding copper and silver');
  }
  if (!Number.isFinite(input.copperSharePercent) || input.copperSharePercent < 0 || input.copperSharePercent > 100) {
    throw new RangeError('copperSharePercent must be from 0 to 100');
  }
  const fineGoldGrams = input.goldMassGrams * input.currentPurityPae / 16;
  const totalAdditionGrams = input.targetPurityPae === input.currentPurityPae
    ? 0
    : fineGoldGrams / (input.targetPurityPae / 16) - input.goldMassGrams;
  if (!Number.isFinite(totalAdditionGrams) || totalAdditionGrams < 0) {
    throw new RangeError('unable to calculate alloy addition');
  }
  const copperGrams = totalAdditionGrams * input.copperSharePercent / 100;
  const silverGrams = totalAdditionGrams - copperGrams;
  return {
    totalAdditionGrams, copperGrams, silverGrams,
    finalMassGrams: input.goldMassGrams + totalAdditionGrams,
    fineGoldGrams, targetPurityPae: input.targetPurityPae,
  };
}
