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
  hardnessTendency: 'ကြေးနီပါဝင်မှုကြောင့် မာကျောမှုတိုးနိုင်' | 'ကြေးနီပါဝင်မှုနည်း၍ မာကျောမှုကို စမ်းသပ်ရန်လို' | 'သတ္တုစပ်ဖွဲ့စည်းမှုအလိုက် စမ်းသပ်ရန်လို';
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
  const nonGoldTotal = input.copperGrams + input.silverGrams;
  const colorTendency = input.copperGrams > input.silverGrams * 1.05
    ? 'ကြေးနီသက်ရောက်မှု ပိုများ'
    : input.silverGrams > input.copperGrams * 1.05
      ? 'ငွေသက်ရောက်မှု ပိုများ'
      : 'ကြေးနီနှင့် ငွေ သက်ရောက်မှု နီးစပ်';
  const hardnessTendency = input.copperGrams > 0 && copperPercent >= 5
    ? 'ကြေးနီပါဝင်မှုကြောင့် မာကျောမှုတိုးနိုင်'
    : nonGoldTotal === 0 || copperPercent < 5
      ? 'ကြေးနီပါဝင်မှုနည်း၍ မာကျောမှုကို စမ်းသပ်ရန်လို'
      : 'သတ္တုစပ်ဖွဲ့စည်းမှုအလိုက် စမ်းသပ်ရန်လို';
  return {
    goldMassGrams, fineGoldGrams, copperGrams: input.copperGrams, silverGrams: input.silverGrams,
    totalMassGrams, finalPurityPae: fineGoldGrams / totalMassGrams * 16,
    finalKarat: fineGoldGrams / totalMassGrams * 24,
    copperPercent, silverPercent, goldPercent, totalWeight,
    copperToSilverRatio: input.silverGrams === 0 ? (input.copperGrams === 0 ? null : Infinity) : input.copperGrams / input.silverGrams,
    colorTendency, hardnessTendency,
  };
}
