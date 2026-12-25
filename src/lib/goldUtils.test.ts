import { describe, expect, it } from 'vitest';
import {
  UNITS, addWeights, calculateCashToGold, calculateMoneyToGold, calculateGoldToMoney, calculateGoldDifference, calculateRatiPrice, cashToGold, fromGrams,
  fromTotalPoints, gemToGoldUnits, goldToMoney, normalizeWeight, formatMassWithMyanmar,
  subtractWeights, toGrams, toTotalPoints, waxToGold, waxToGoldWithFactor, weightPerInch,
  type GoldWeight,
} from './goldUtils';

const zero: GoldWeight = { kyat: 0, pae: 0, yway: 0, point: 0 };

describe('canonical Myanmar gold units', () => {
  it('uses the approved 1280-point hierarchy', () => {
    expect(UNITS.POINTS_PER_KYAT).toBe(1280);
    expect(toTotalPoints({ kyat: 1, pae: 0, yway: 0, point: 0 })).toBe(1280);
    expect(toTotalPoints({ kyat: 0, pae: 1, yway: 0, point: 0 })).toBe(80);
    expect(toTotalPoints({ kyat: 0, pae: 0, yway: 1, point: 0 })).toBe(10);
  });

  it('normalizes overflow without changing total weight', () => {
    const value = { kyat: 0, pae: 16, yway: 8, point: 10 };
    expect(normalizeWeight(value)).toEqual({ kyat: 1, pae: 1, yway: 1, point: 0 });
    expect(toTotalPoints(normalizeWeight(value))).toBe(toTotalPoints(value));
  });

  it('adds and subtracts weights in the same point system', () => {
    const onePae: GoldWeight = { kyat: 0, pae: 1, yway: 0, point: 0 };
    const threeYway: GoldWeight = { kyat: 0, pae: 0, yway: 3, point: 0 };
    expect(addWeights([onePae, threeYway])).toEqual({ kyat: 0, pae: 1, yway: 3, point: 0 });
    expect(subtractWeights(onePae, threeYway)).toEqual({ kyat: 0, pae: 0, yway: 5, point: 0 });
    expect(subtractWeights(threeYway, onePae)).toBeNull();
  });

  it('round-trips points to one decimal point', () => {
    expect(fromTotalPoints(1290.4)).toEqual({ kyat: 1, pae: 0, yway: 1, point: 0.4 });
  });
});

describe('gold money and workshop calculations', () => {
  it('prices gold and wastage with purity on a 16-pae scale', () => {
    const oneKyat = { kyat: 1, pae: 0, yway: 0, point: 0 };
    expect(goldToMoney(oneKyat, zero, 10_900_000, 16)).toBe(10_900_000);
    expect(goldToMoney(oneKyat, zero, 10_900_000, 8)).toBe(5_450_000);
  });

  it('breaks a gold quotation into metal price, wastage and total', () => {
    const oneKyat = { kyat: 1, pae: 0, yway: 0, point: 0 };
    const onePae = { kyat: 0, pae: 1, yway: 0, point: 0 };
    const result = calculateGoldToMoney(oneKyat, onePae, 10_900_000, 16);
    expect(result.goldCost).toBe(10_900_000);
    expect(result.wastageCost).toBe(681_250);
    expect(result.totalCost).toBe(11_581_250);
    expect(goldToMoney(oneKyat, onePae, 10_900_000, 16)).toBe(result.totalCost);
  });

  it('rejects invalid market prices, purity and negative amounts', () => {
    expect(() => goldToMoney(zero, zero, 0, 16)).toThrow(RangeError);
    expect(() => goldToMoney(zero, zero, 100, 17)).toThrow(RangeError);
    expect(() => toTotalPoints({ ...zero, pae: -1 })).toThrow(RangeError);
  });

  it('converts cash into the same 1280-point weight scale', () => {
    const result = cashToGold(1_000_000, 10_900_000, 0, 0, 16, false, false);
    expect(toTotalPoints(result)).toBe(117.4);
  });

  it('exposes money-to-gold wastage cost and insufficient-budget status', () => {
    const wastage = { kyat: 0, pae: 0, yway: 1, point: 0 };
    const result = calculateMoneyToGold(50_000, 10_900_000, 16, wastage);
    expect(result).toMatchObject({
      status: 'insufficient',
      wastageCost: 85_156.25,
      remainingCash: -35_156.25,
      weightPae: 0,
    });
    const affordable = calculateMoneyToGold(1_000_000, 10_900_000, 16, wastage);
    expect(affordable.status).toBe('ok');
    expect(affordable.remainingCash).toBe(914_843.75);
    expect(affordable.weightPae).toBeCloseTo(1.343, 3);
  });

  it('rounds affordable gold weight down so its value never exceeds remaining cash', () => {
    // At this price each point costs 10,000 MMK; 10,600 MMK buys 1.06
    // points, so the 0.1-point display precision must return 1.0, not 1.1.
    const result = calculateCashToGold(10_600, 12_800_000, 0, 0, 16, false, false);
    expect(result.status).toBe('ok');
    expect(toTotalPoints(result.weight)).toBe(1);
    expect(toTotalPoints(result.weight) * (12_800_000 / 1280)).toBeLessThanOrEqual(result.remainingCash);
  });

  it('reports fees and insufficient cash instead of hiding a zero-weight result', () => {
    const result = calculateCashToGold(50_000, 10_900_000, 1, 30_000, 16, true, true);
    expect(result).toMatchObject({
      status: 'insufficient',
      wastageFee: 85_156.25,
      laborFee: 30_000,
      remainingCash: -65_156.25,
      weight: zero,
    });
  });

  it('deducts selected wastage and labor before calculating the purchasable weight', () => {
    const result = calculateCashToGold(1_000_000, 10_900_000, 1, 30_000, 16, true, true);
    expect(result.status).toBe('ok');
    expect(result.wastageFee).toBe(85_156.25);
    expect(result.laborFee).toBe(30_000);
    expect(result.remainingCash).toBe(884_843.75);
    expect(toTotalPoints(result.weight)).toBeCloseTo(103.9, 1);
  });

  it('calculates take/return using identical 1280-point units', () => {
    const onePae = { kyat: 0, pae: 1, yway: 0, point: 0 };
    const eightYway = { kyat: 0, pae: 0, yway: 8, point: 0 };
    const sevenYway = { kyat: 0, pae: 0, yway: 7, point: 0 };
    expect(calculateGoldDifference(onePae, eightYway, zero)).toMatchObject({
      kyat: 0, pae: 0, yway: 0, point: 0, status: 'ကိုက်ညီ',
    });
    expect(calculateGoldDifference(onePae, onePae, { ...zero, point: 1 }).status).toBe('ထပ်ပေးရန်');
    expect(calculateGoldDifference(onePae, { ...onePae, point: 0 }, { ...zero, point: 0 }).status).toBe('ကိုက်ညီ');
    expect(calculateGoldDifference(onePae, sevenYway, zero).status).toBe('ပြန်ကျန်');
  });

  it('rounds ratti totals to exactly two decimal places', () => {
    expect(calculateRatiPrice(1.234, 15_000, 1.5)).toEqual({
      ratiTotal: 1.85,
      totalPrice: 27_750,
    });
    expect(calculateRatiPrice(0.333, 12_000, 1.5).ratiTotal).toBe(0.5);
  });

  it('calculates per-inch totals from kyat, pae, yway and point units', () => {
    expect(weightPerInch(2, 1, 2, 3, 4)).toMatchObject({
      kyat: 2, pae: 4, yway: 6, point: 8, totalPts: 2948,
    });
    expect(weightPerInch(2, 0, 0, 1, 0)).toMatchObject({ yway: 2, totalPts: 20 });
  });
});

describe('metric conversion and shop-specific estimates', () => {
  it('uses exact metric carat mass and does not invent a ratti convention', () => {
    const result = gemToGoldUnits(1);
    expect(result.grams).toBe(0.2);
    expect(result.ratti).toBeNull();
    expect(toGrams(result)).toBeCloseTo(0.2, 3);
  });

  it('supports both configured gram-per-kyat standards', () => {
    expect(fromGrams(16.606, 'old')).toEqual({ kyat: 1, pae: 0, yway: 0, point: 0 });
    expect(fromGrams(16.329, 'new')).toEqual({ kyat: 1, pae: 0, yway: 0, point: 0 });
  });

  it('formats grams with the selected Myanmar mass standard', () => {
    expect(formatMassWithMyanmar(16.606, 'old')).toContain('1 ကျပ် 0 ပဲ');
    expect(formatMassWithMyanmar(16.329, 'new')).toContain('1 ကျပ် 0 ပဲ');
  });

  it('preserves sub-yway gram precision', () => {
    const weight = fromGrams(1, 'old');
    expect(toGrams(weight, 'old')).toBeCloseTo(1, 2);
  });

  it('keeps legacy wax lookup labeled as estimates and supports shop-configured factors', () => {
    expect(waxToGold(5, 14)).toBe(72.5);
    expect(() => waxToGold(5, 11)).toThrow(RangeError);
    expect(waxToGoldWithFactor(5, 14.2)).toBe(71);
    expect(() => waxToGoldWithFactor(5, 0)).toThrow(RangeError);
    expect(() => waxToGoldWithFactor(-1, 14.2)).toThrow(RangeError);
  });
});
