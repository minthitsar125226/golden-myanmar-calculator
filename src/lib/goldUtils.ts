export const UNITS = {
  KYAT_TO_PAE: 16,
  PAE_TO_YWAY: 8,
  YWAY_TO_POINT: 10,
  KYAT_TO_GRAM_OLD: 16.606,
  KYAT_TO_GRAM_NEW: 16.329,
  POINTS_PER_KYAT: 1280, // 16 * 8 * 10
  POINTS_PER_PAE: 80,    // 8 * 10
  POINTS_PER_YWAY: 10,
};

export interface GoldWeight {
  kyat: number;
  pae: number;
  yway: number;
  point: number;
}

/** Convert weight to total points: 1K=1280pt, 1P=80pt, 1Y=10pt */
export function toTotalPoints(w: GoldWeight): number {
  return (((w.kyat * 16 + w.pae) * 8 + w.yway) * 10) + w.point;
}

/** Convert total points back to Kyat/Pae/Yway/Point (matching Python pts_to_gold) */
export function fromTotalPoints(totalPts: number): GoldWeight {
  const point = Math.round((totalPts % 10) * 10) / 10;
  const totalYway = Math.floor(totalPts / 10);
  const yway = totalYway % 8;
  const totalPae = Math.floor(totalYway / 8);
  const pae = totalPae % 16;
  const kyat = Math.floor(totalPae / 16);
  return { kyat, pae, yway, point };
}

/** Normalize a weight (overflow handling) */
export function normalizeWeight(w: GoldWeight): GoldWeight {
  return fromTotalPoints(toTotalPoints(w));
}

/** Add two or more gold weights (Python: gold_addition) */
export function addWeights(weights: GoldWeight[]): GoldWeight {
  const total = weights.reduce((sum, w) => sum + toTotalPoints(w), 0);
  return fromTotalPoints(total);
}

/** Subtract weight b from a. Returns null if a < b (Python: gold_subtraction) */
export function subtractWeights(a: GoldWeight, b: GoldWeight): GoldWeight | null {
  const ptsA = toTotalPoints(a);
  const ptsB = toTotalPoints(b);
  if (ptsA < ptsB) return null;
  return fromTotalPoints(ptsA - ptsB);
}

/** Gold to money with purity (Python: gold_to_money) */
export function goldToMoney(
  weight: GoldWeight,
  wastage: GoldWeight,
  goldPrice: number,
  purity: number
): number {
  const totalPae = toTotalPoints(weight) / UNITS.POINTS_PER_PAE +
                   toTotalPoints(wastage) / UNITS.POINTS_PER_PAE;
  return (goldPrice / 16) * (purity / 16) * totalPae;
}

/** Money to gold: how much gold you get for a budget (Python: money_to_gold) */
export function moneyToGold(
  budget: number,
  goldPrice: number,
  purity: number,
  wastage: GoldWeight
): number {
  const onePaePrice = (goldPrice / 16) * (purity / 16);
  const totalPaeFromMoney = onePaePrice > 0 ? budget / onePaePrice : 0;
  const wastagePae = toTotalPoints(wastage) / UNITS.POINTS_PER_PAE;
  return Math.max(0, totalPaeFromMoney - wastagePae);
}

/** Comprehensive gold price calculation (Python: calculate_gold_price_comprehensive) */
export function calculatePrice(w: GoldWeight, goldPrice: number): number {
  const totalPae = (w.kyat * 16) + w.pae + (w.yway / 8) + (w.point / 80);
  return (totalPae / 16) * goldPrice;
}

/** Cash to gold with wastage and labor (Python: cash_to_gold_flexible) */
export function cashToGold(
  cashAmount: number,
  goldPrice16Pae: number,
  wastageYway: number,
  laborFee: number,
  paeyayValue: number,
  useWaste: boolean,
  useLabor: boolean
): GoldWeight {
  const currentGoldPrice = (goldPrice16Pae / 16) * paeyayValue;
  const pricePerPoint = currentGoldPrice / 1280;

  let deduction = 0;
  if (useWaste) deduction += wastageYway * (currentGoldPrice / 128);
  if (useLabor) deduction += laborFee;

  const remainingCash = cashAmount - deduction;
  if (remainingCash <= 0) return emptyWeight();

  const totalPoints = remainingCash / pricePerPoint;
  const k = Math.floor(totalPoints / 1280);
  let remaining = totalPoints % 1280;
  const p = Math.floor(remaining / 80);
  remaining = remaining % 80;
  const y = Math.floor(remaining / 10);
  const pt = Math.round((remaining % 10) * 10) / 10;

  return { kyat: k, pae: p, yway: y, point: pt };
}

/** Gold difference calculation (Python: calculate_gold_difference) */
export interface GoldDifferenceResult extends GoldWeight {
  status: 'ပိုအပ်' | 'လိုအပ်' | 'ကိုက်ညီ';
}

/** Gold difference using Python's 1200/75/10 point system */
export function calculateGoldDifference(
  given: GoldWeight,
  returned: GoldWeight,
  waste: GoldWeight
): GoldDifferenceResult {
  // Python: (k * 1200) + (p * 75) + (y * 10) + pt
  const toPoints = (w: GoldWeight) => (w.kyat * 1200) + (w.pae * 75) + (w.yway * 10) + w.point;
  
  const givenTotal = toPoints(given);
  const returnTotal = toPoints(returned);
  const wasteTotal = toPoints(waste);
  const actualReturn = returnTotal + wasteTotal;

  const diff = actualReturn - givenTotal;
  const absDiff = Math.abs(diff);

  return {
    kyat: Math.floor(absDiff / 1200),
    pae: Math.floor((absDiff % 1200) / 75),
    yway: Math.floor((absDiff % 75) / 10),
    point: Math.round((absDiff % 10) * 10) / 10,
    status: diff > 0 ? 'ပိုအပ်' : diff < 0 ? 'လိုအပ်' : 'ကိုက်ညီ',
  };
}

/** Gem carat to gold units (Python: gem_to_gold_units) */
export interface GemConversion extends GoldWeight {
  ratti: number;
}

export function gemToGoldUnits(carat: number): GemConversion {
  const totalGoldPoints = carat * 19.264;
  return {
    kyat: Math.floor(totalGoldPoints / 120),
    pae: Math.floor((totalGoldPoints % 120) / 7.5),
    yway: Math.floor((totalGoldPoints % 7.5) / 1),
    point: Math.round((totalGoldPoints % 1) * 100) / 10,
    ratti: Math.round(carat * 1.1 * 100) / 100,
  };
}

/** Wax to gold calculator (Python: wax_to_gold_calculator) */
export function waxToGold(waxWeight: number, paeYe: number): number {
  const factors: Record<number, number> = {
    12: 13.5, 13: 14.0, 14: 14.5, 14.2: 14.6,
    15: 15.0, 15.2: 15.2, 16: 15.8,
  };
  const factor = factors[paeYe] ?? 14.5;
  return waxWeight * factor;
}

/** Weight per inch comprehensive (Python: weight_per_inch_comprehensive) */
export function weightPerInch(
  inches: number,
  ywayPerInch: number,
  pointPerInch: number
): GoldWeight & { totalPts: number } {
  const totalPointsPerInch = ywayPerInch * 10 + pointPerInch;
  const grandTotalPoints = inches * totalPointsPerInch;
  return {
    ...fromTotalPoints(grandTotalPoints),
    totalPts: Math.round(grandTotalPoints * 10) / 10,
  };
}

/** Convert grams to gold weight - old system 16.606g per kyat */
export function fromGramsOld(grams: number): GoldWeight {
  const totalKyat = grams / UNITS.KYAT_TO_GRAM_OLD;
  const kyat = Math.floor(totalKyat);
  const pae = Math.floor((totalKyat - kyat) * 16);
  const yway = Math.round(((totalKyat - kyat) * 16 - pae) * 8);
  // Handle overflow
  let finalPae = pae;
  let finalYway = yway;
  let finalKyat = kyat;
  if (finalYway === 8) { finalPae += 1; finalYway = 0; }
  if (finalPae === 16) { finalKyat += 1; finalPae = 0; }
  return { kyat: finalKyat, pae: finalPae, yway: finalYway, point: 0 };
}

/** Convert grams to gold weight - new system 16.329g per kyat */
export function fromGramsNew(grams: number): GoldWeight {
  const totalKyat = grams / UNITS.KYAT_TO_GRAM_NEW;
  const kyat = Math.floor(totalKyat);
  const pae = Math.floor((totalKyat - kyat) * 16);
  const yway = Math.round(((totalKyat - kyat) * 16 - pae) * 8);
  let finalPae = pae;
  let finalYway = yway;
  let finalKyat = kyat;
  if (finalYway === 8) { finalPae += 1; finalYway = 0; }
  if (finalPae === 16) { finalKyat += 1; finalPae = 0; }
  return { kyat: finalKyat, pae: finalPae, yway: finalYway, point: 0 };
}

/** Convert gold weight to grams (old system) */
export function toGrams(w: GoldWeight): number {
  const kyatEquivalent =
    w.kyat + w.pae / 16 + w.yway / 128 + w.point / 1280;
  return kyatEquivalent * UNITS.KYAT_TO_GRAM_OLD;
}

/** Calculate rati price (Python: calculate_rati_price) */
export function calculateRatiPrice(carat: number, pricePerRati: number): { ratiTotal: number; totalPrice: number } {
  const ratiTotal = carat * 1.1;
  return { ratiTotal, totalPrice: ratiTotal * pricePerRati };
}

export function formatWeight(w: GoldWeight): string {
  return `${w.kyat}K ${w.pae}P ${w.yway}Y ${w.point}Pt`;
}

export function formatMMK(amount: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(amount));
}

export const emptyWeight = (): GoldWeight => ({ kyat: 0, pae: 0, yway: 0, point: 0 });
