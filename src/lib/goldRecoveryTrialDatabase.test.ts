import { describe, expect, it } from 'vitest';
import { calculateObservedRecoveryRate, createGoldRecoveryTrial, getHistoricalRecoveryRate, parseGoldRecoveryTrials } from './goldRecoveryTrialDatabase';

describe('gold recovery workshop trials', () => {
  it('derives recovery from measured input and recovered fine-gold masses', () => {
    expect(calculateObservedRecoveryRate({ inputMassGrams: 100, inputPurityPae: 12, recoveredMassGrams: 71.25, recoveredPurityPae: 16 })).toBeCloseTo(95);
  });
  it('weights multiple trials by their input fine-gold mass', () => {
    const a = createGoldRecoveryTrial({ inputMassGrams: 100, inputPurityPae: 12, recoveredMassGrams: 71.25, recoveredPurityPae: 16 });
    const b = createGoldRecoveryTrial({ inputMassGrams: 50, inputPurityPae: 12, recoveredMassGrams: 37.5, recoveredPurityPae: 16 });
    expect(getHistoricalRecoveryRate([a, b])).toBeCloseTo(96.6666666667);
  });
  it('returns null without workshop history and safely parses stored trials', () => {
    expect(getHistoricalRecoveryRate([])).toBeNull();
    expect(parseGoldRecoveryTrials(null)).toEqual([]);
    expect(parseGoldRecoveryTrials('invalid')).toEqual([]);
  });
  it('drops invalid timestamps, duplicate IDs and inconsistent stored rates', () => {
    const item = createGoldRecoveryTrial({
      inputMassGrams: 100, inputPurityPae: 12, recoveredMassGrams: 71.25, recoveredPurityPae: 16,
    }, new Date('2026-01-01T00:00:00.000Z'));
    const parsed = parseGoldRecoveryTrials(JSON.stringify([
      item, { ...item, id: 'bad-date', createdAt: 'not-a-date' },
      { ...item, recoveryRatePercent: 12 }, { ...item, recoveredMassGrams: 70 },
    ]));
    expect(parsed).toEqual([item]);
  });
  it('rejects impossible measured recovery above input fine gold', () => {
    expect(() => calculateObservedRecoveryRate({ inputMassGrams: 10, inputPurityPae: 10, recoveredMassGrams: 10, recoveredPurityPae: 16 })).toThrow(RangeError);
  });
});
