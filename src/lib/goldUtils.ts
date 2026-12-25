/**
 * Production calculation core for Myanmar goldsmith workflows.
 *
 * Canonical units:
 *   1 kyat = 16 pae = 128 yway = 1,280 points
 *   1 pae = 80 points; 1 yway = 10 points
 *
 * Monetary functions assume goldPrice16Pae is the market price for one
 * kyat (16 pae) at 16-pae purity. Purity is expressed on a 0..16 scale.
 */
export const UNITS = {
  KYAT_TO_PAE: 16,
  PAE_TO_YWAY: 8,
  YWAY_TO_POINT: 10,
  KYAT_TO_GRAM_OLD: 16.606,
  KYAT_TO_GRAM_NEW: 16.329,
  POINTS_PER_KYAT: 1280,
  POINTS_PER_PAE: 80,
  POINTS_PER_YWAY: 10,
  CARAT_TO_GRAM: 0.2,
} as const;

export interface GoldWeight {
  kyat: number;
  pae: number;
  yway: number;
  point: number;
}

export type GramStandard = 'old' | 'new';

const round1 = (value: number): number => Math.round((value + Number.EPSILON) * 10) / 10;

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be a finite number`);
}
function assertNonNegative(name: string, value: number): void {
  assertFinite(name, value);
  if (value < 0) throw new RangeError(`${name} must not be negative`);
}
function assertWeight(weight: GoldWeight, name = 'weight'): void {
  if (!weight || typeof weight !== 'object') throw new TypeError(`${name} is required`);
  for (const key of ['kyat', 'pae', 'yway', 'point'] as const) {
    assertNonNegative(`${name}.${key}`, weight[key]);
  }
}
function assertPositive(name: string, value: number): void {
  assertFinite(name, value);
  if (value <= 0) throw new RangeError(`${name} must be greater than zero`);
}

/** Convert a normalized or overflow-form weight to canonical points. */
export function toTotalPoints(w: GoldWeight): number {
  assertWeight(w);
  return round1((((w.kyat * 16 + w.pae) * 8 + w.yway) * 10) + w.point);
}

/** Convert canonical points to kyat/pae/yway/point, rounded to 0.1 point. */
export function fromTotalPoints(totalPts: number): GoldWeight {
  assertNonNegative('totalPts', totalPts);
  let remaining = round1(totalPts);
  const kyat = Math.floor(remaining / 1280);
  remaining = round1(remaining - kyat * 1280);
  const pae = Math.floor(remaining / 80);
  remaining = round1(remaining - pae * 80);
  const yway = Math.floor(remaining / 10);
  const point = round1(remaining - yway * 10);
  return { kyat, pae, yway, point };
}

export function normalizeWeight(w: GoldWeight): GoldWeight {
  return fromTotalPoints(toTotalPoints(w));
}

export function addWeights(weights: GoldWeight[]): GoldWeight {
  if (!Array.isArray(weights)) throw new TypeError('weights must be an array');
  return fromTotalPoints(weights.reduce((sum, w) => sum + toTotalPoints(w), 0));
}

export function subtractWeights(a: GoldWeight, b: GoldWeight): GoldWeight | null {
  const difference = toTotalPoints(a) - toTotalPoints(b);
  return difference < 0 ? null : fromTotalPoints(difference);
}

export interface GoldToMoneyResult {
  goldCost: number;
  wastageCost: number;
  totalCost: number;
}

/** Price gold and wastage separately for a transparent shop quotation. */
export function calculateGoldToMoney(
  weight: GoldWeight, wastage: GoldWeight, goldPrice16Pae: number, purity: number
): GoldToMoneyResult {
  assertPositive('goldPrice16Pae', goldPrice16Pae);
  assertFinite('purity', purity);
  if (purity <= 0 || purity > 16) throw new RangeError('purity must be in the range (0, 16]');
  const pricePerPae = (goldPrice16Pae / 16) * (purity / 16);
  const goldCost = (toTotalPoints(weight) / 80) * pricePerPae;
  const wastageCost = (toTotalPoints(wastage) / 80) * pricePerPae;
  return { goldCost, wastageCost, totalCost: goldCost + wastageCost };
}

/** Backward-compatible total price including workmanship wastage weight. */
export function goldToMoney(
  weight: GoldWeight, wastage: GoldWeight, goldPrice16Pae: number, purity: number
): number {
  return calculateGoldToMoney(weight, wastage, goldPrice16Pae, purity).totalCost;
}

export interface MoneyToGoldResult {
  weightPae: number;
  status: 'ok' | 'insufficient';
  wastageCost: number;
  remainingCash: number;
}

/** Calculate money-to-gold with explicit wastage cost and shortfall status. */
export function calculateMoneyToGold(
  budget: number, goldPrice16Pae: number, purity: number, wastage: GoldWeight
): MoneyToGoldResult {
  assertNonNegative('budget', budget);
  assertPositive('goldPrice16Pae', goldPrice16Pae);
  assertFinite('purity', purity);
  if (purity <= 0 || purity > 16) throw new RangeError('purity must be in the range (0, 16]');
  const onePaePrice = (goldPrice16Pae / 16) * (purity / 16);
  const wastagePae = toTotalPoints(wastage) / 80;
  const wastageCost = wastagePae * onePaePrice;
  const remainingCash = budget - wastageCost;
  return {
    weightPae: remainingCash > 0 ? remainingCash / onePaePrice : 0,
    status: remainingCash > 0 ? 'ok' : 'insufficient',
    wastageCost,
    remainingCash,
  };
}

/** Backward-compatible weight-only result; prefer calculateMoneyToGold for UI. */
export function moneyToGold(
  budget: number, goldPrice16Pae: number, purity: number, wastage: GoldWeight
): number {
  return calculateMoneyToGold(budget, goldPrice16Pae, purity, wastage).weightPae;
}

/** Price a weight using a 16-pae kyat price; no purity adjustment is applied. */
export function calculatePrice(w: GoldWeight, goldPrice16Pae: number): number {
  assertPositive('goldPrice16Pae', goldPrice16Pae);
  return (toTotalPoints(w) / 1280) * goldPrice16Pae;
}

export interface CashToGoldResult {
  weight: GoldWeight;
  status: 'ok' | 'insufficient';
  wastageFee: number;
  laborFee: number;
  remainingCash: number;
}

/** Calculate cash-to-gold and expose fees/shortfall instead of silently returning zero. */
export function calculateCashToGold(
  cashAmount: number, goldPrice16Pae: number, wastageYway: number, laborFee: number,
  paeyayValue: number, useWaste: boolean, useLabor: boolean
): CashToGoldResult {
  assertNonNegative('cashAmount', cashAmount);
  assertPositive('goldPrice16Pae', goldPrice16Pae);
  assertNonNegative('wastageYway', wastageYway);
  assertNonNegative('laborFee', laborFee);
  assertFinite('paeyayValue', paeyayValue);
  if (paeyayValue <= 0 || paeyayValue > 16) throw new RangeError('paeyayValue must be in the range (0, 16]');
  const currentKyatPrice = goldPrice16Pae * (paeyayValue / 16);
  const pricePerPoint = currentKyatPrice / 1280;
  const wastageFee = useWaste ? wastageYway * (currentKyatPrice / 128) : 0;
  const laborCost = useLabor ? laborFee : 0;
  const remainingCash = cashAmount - wastageFee - laborCost;
  // Weight is represented to 0.1 point. Round DOWN so the quoted metal
  // value can never exceed the cash left after fees.
  const affordablePoints = remainingCash > 0
    ? Math.floor((remainingCash / pricePerPoint + 1e-9) * 10) / 10
    : 0;
  const weight = affordablePoints > 0 ? fromTotalPoints(affordablePoints) : emptyWeight();
  const status = affordablePoints > 0 ? 'ok' : 'insufficient';
  return {
    weight, status, wastageFee, laborFee: laborCost, remainingCash,
  };
}

/** Backward-compatible weight-only helper; prefer calculateCashToGold for UI. */
export function cashToGold(
  cashAmount: number, goldPrice16Pae: number, wastageYway: number, laborFee: number,
  paeyayValue: number, useWaste: boolean, useLabor: boolean
): GoldWeight {
  return calculateCashToGold(cashAmount, goldPrice16Pae, wastageYway, laborFee, paeyayValue, useWaste, useLabor).weight;
}

export interface GoldDifferenceResult extends GoldWeight {
  status: 'ထပ်ပေးရန်' | 'ပြန်ကျန်' | 'ကိုက်ညီ';
}

/** Compare returned item + wastage against gold given. Positive means extra gold is required; negative means gold remains. */
export function calculateGoldDifference(
  given: GoldWeight, returned: GoldWeight, waste: GoldWeight
): GoldDifferenceResult {
  const difference = toTotalPoints(returned) + toTotalPoints(waste) - toTotalPoints(given);
  return {
    ...fromTotalPoints(Math.abs(difference)),
    status: difference > 0 ? 'ထပ်ပေးရန်' : difference < 0 ? 'ပြန်ကျန်' : 'ကိုက်ညီ',
  };
}

/**
 * Metric carat is exact (1 ct = 0.2 g). The displayed Myanmar gold-weight
 * equivalent is a mass conversion using the selected kyat/gram convention;
 * it is NOT a statement that gemstone mass is equivalent to gold value.
 * Ratti is deliberately null: no single Myanmar-market ratti convention has
 * been verified. Callers must obtain a shop-approved mg-per-ratti setting.
 */
export interface GemConversion extends GoldWeight {
  grams: number;
  ratti: number | null;
}
export function gemToGoldUnits(carat: number, gramStandard: GramStandard = 'old'): GemConversion {
  assertNonNegative('carat', carat);
  const grams = carat * UNITS.CARAT_TO_GRAM;
  const gramsPerKyat = gramStandard === 'old' ? UNITS.KYAT_TO_GRAM_OLD : UNITS.KYAT_TO_GRAM_NEW;
  return { ...fromTotalPoints((grams / gramsPerKyat) * 1280), grams, ratti: null };
}

/** Legacy lookup: factors are illustrative shop/process estimates, not a verified Myanmar-wide standard. Prefer waxToGoldWithFactor for user-configured shop factors. */
const WAX_FACTORS: Readonly<Record<number, number>> = {
  12: 13.5, 13: 14.0, 14: 14.5, 14.2: 14.6, 15: 15.0, 15.2: 15.2, 16: 15.8,
};
export function waxToGold(waxWeight: number, paeYe: number): number {
  assertNonNegative('waxWeight', waxWeight);
  const factor = WAX_FACTORS[paeYe];
  if (factor === undefined) throw new RangeError('Unsupported purity: configure a verified wax factor');
  return waxToGoldWithFactor(waxWeight, factor);
}

/** Calculate wax mass using a factor configured/verified by the individual shop. */
export function waxToGoldWithFactor(waxWeight: number, factor: number): number {
  assertNonNegative('waxWeight', waxWeight);
  assertPositive('waxFactor', factor);
  return waxWeight * factor;
}

export function weightPerInch(
  inches: number,
  kyatPerInch: number,
  paePerInch: number,
  ywayPerInch: number,
  pointPerInch: number,
): GoldWeight & { totalPts: number } {
  assertNonNegative('inches', inches);
  assertNonNegative('kyatPerInch', kyatPerInch);
  assertNonNegative('paePerInch', paePerInch);
  assertNonNegative('ywayPerInch', ywayPerInch);
  assertNonNegative('pointPerInch', pointPerInch);
  const pointsPerInch = kyatPerInch * 1280 + paePerInch * 80 + ywayPerInch * 10 + pointPerInch;
  const totalPts = round1(inches * pointsPerInch);
  return { ...fromTotalPoints(totalPts), totalPts };
}

function gramsPerKyat(standard: GramStandard): number {
  return standard === 'old' ? UNITS.KYAT_TO_GRAM_OLD : UNITS.KYAT_TO_GRAM_NEW;
}
export function fromGrams(grams: number, standard: GramStandard = 'old'): GoldWeight {
  assertNonNegative('grams', grams);
  return fromTotalPoints((grams / gramsPerKyat(standard)) * 1280);
}
export function fromGramsOld(grams: number): GoldWeight { return fromGrams(grams, 'old'); }
export function fromGramsNew(grams: number): GoldWeight { return fromGrams(grams, 'new'); }
export function toGrams(w: GoldWeight, standard: GramStandard = 'old'): number {
  return (toTotalPoints(w) / 1280) * gramsPerKyat(standard);
}

export function calculateRatiPrice(
  carat: number, pricePerRati: number, rattiPerCarat: number
): { ratiTotal: number; totalPrice: number } {
  assertNonNegative('carat', carat);
  assertNonNegative('pricePerRati', pricePerRati);
  assertPositive('rattiPerCarat', rattiPerCarat);
  // Ratti is displayed to two decimal places; round the actual ratti value,
  // rather than rounding a value scaled by 100 to only one decimal place.
  const ratiTotal = Math.round((carat * rattiPerCarat + Number.EPSILON) * 100) / 100;
  return { ratiTotal, totalPrice: ratiTotal * pricePerRati };
}

export function formatWeight(w: GoldWeight): string {
  const n = normalizeWeight(w);
  return `${n.kyat}K ${n.pae}P ${n.yway}Y ${n.point}Pt`;
}
export function formatMMK(amount: number): string {
  assertFinite('amount', amount);
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(amount));
}
export const emptyWeight = (): GoldWeight => ({ kyat: 0, pae: 0, yway: 0, point: 0 });

/** Display one physical mass in grams and the selected Myanmar kyat/pae/yway/point convention. */
export function formatMassWithMyanmar(grams: number, standard: GramStandard = 'old'): string {
  assertNonNegative('grams', grams);
  const weight = fromGrams(grams, standard);
  return `${grams.toFixed(3)} g · ${weight.kyat} ကျပ် ${weight.pae} ပဲ ${weight.yway} ရွေး ${weight.point.toFixed(1)} ပွိုင့်`;
}
