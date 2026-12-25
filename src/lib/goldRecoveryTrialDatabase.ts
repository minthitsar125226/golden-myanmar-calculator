export interface GoldRecoveryTrial {
  id: string;
  createdAt: string;
  inputMassGrams: number;
  inputPurityPae: number;
  recoveredMassGrams: number;
  recoveredPurityPae: number;
  recoveryRatePercent: number;
}
export const GOLD_RECOVERY_TRIALS_STORAGE_KEY = 'goldsmith-gold-recovery-trials-v1';

export function calculateObservedRecoveryRate(input: Omit<GoldRecoveryTrial, 'id' | 'createdAt' | 'recoveryRatePercent'>): number {
  const values = [input.inputMassGrams, input.inputPurityPae, input.recoveredMassGrams, input.recoveredPurityPae];
  if (!values.every(Number.isFinite) || input.inputMassGrams <= 0 || input.inputPurityPae <= 0 || input.inputPurityPae > 16 ||
      input.recoveredMassGrams < 0 || input.recoveredPurityPae <= 0 || input.recoveredPurityPae > 16) {
    throw new RangeError('Invalid measured recovery trial values');
  }
  const inputFineGold = input.inputMassGrams * input.inputPurityPae / 16;
  const recoveredFineGold = input.recoveredMassGrams * input.recoveredPurityPae / 16;
  const rate = recoveredFineGold / inputFineGold * 100;
  if (!Number.isFinite(rate) || rate < 0 || rate > 100.000001) throw new RangeError('Measured recovered fine gold cannot exceed input fine gold');
  return Math.min(100, rate);
}

export function createGoldRecoveryTrial(input: Omit<GoldRecoveryTrial, 'id' | 'createdAt' | 'recoveryRatePercent'>, now = new Date()): GoldRecoveryTrial {
  const recoveryRatePercent = calculateObservedRecoveryRate(input);
  return { ...input, recoveryRatePercent, id: globalThis.crypto?.randomUUID?.() ?? `recovery-${now.getTime()}-${Math.random().toString(36).slice(2)}`, createdAt: now.toISOString() };
}

export function parseGoldRecoveryTrials(raw: string | null): GoldRecoveryTrial[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seenIds = new Set<string>();
    return parsed.filter((row): row is GoldRecoveryTrial => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
      const t = row as Partial<GoldRecoveryTrial>;
      if (typeof t.id !== 'string' || !t.id.trim() ||
          typeof t.createdAt !== 'string' || !Number.isFinite(Date.parse(t.createdAt)) ||
          ![t.inputMassGrams, t.inputPurityPae, t.recoveredMassGrams, t.recoveredPurityPae, t.recoveryRatePercent].every(v => typeof v === 'number' && Number.isFinite(v)) ||
          t.inputMassGrams! <= 0 || t.inputPurityPae! <= 0 || t.inputPurityPae! > 16 ||
          t.recoveredMassGrams! < 0 || t.recoveredPurityPae! <= 0 || t.recoveredPurityPae! > 16 ||
          t.recoveryRatePercent! < 0 || t.recoveryRatePercent! > 100 || seenIds.has(t.id)) return false;
      try {
        const calculated = calculateObservedRecoveryRate({
          inputMassGrams: t.inputMassGrams!, inputPurityPae: t.inputPurityPae!,
          recoveredMassGrams: t.recoveredMassGrams!, recoveredPurityPae: t.recoveredPurityPae!,
        });
        if (Math.abs(calculated - t.recoveryRatePercent!) > 0.0001) return false;
      } catch { return false; }
      seenIds.add(t.id);
      return true;
    });
  } catch { return []; }
}

/** Fine-gold-weighted rate across measured workshop trials; null means no usable history. */
export function getHistoricalRecoveryRate(trials: GoldRecoveryTrial[]): number | null {
  if (trials.length === 0) return null;
  const inputFineGold = trials.reduce((sum, t) => sum + t.inputMassGrams * t.inputPurityPae / 16, 0);
  const recoveredFineGold = trials.reduce((sum, t) => sum + t.recoveredMassGrams * t.recoveredPurityPae / 16, 0);
  if (!(inputFineGold > 0)) return null;
  return recoveredFineGold / inputFineGold * 100;
}
