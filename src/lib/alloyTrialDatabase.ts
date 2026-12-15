import type { GramStandard, GoldWeight } from './goldUtils';
import type { GoldAlloyCompositionResult } from './goldAlloyComposition';

export type AlloyTrialStatus = 'draft' | 'tested' | 'verified';
export type AlloyWorkCondition = 'as-cast' | 'annealed' | 'cold-worked';
export interface AlloyTrial {
  id: string;
  name: string;
  createdAt: string;
  status: AlloyTrialStatus;
  goldWeight: GoldWeight;
  goldPurityPae: number;
  copperGrams: number;
  silverGrams: number;
  gramStandard: GramStandard;
  theoreticalPurityPae: number;
  measuredPurityPae: number | null;
  observedColor: string;
  workCondition: AlloyWorkCondition;
  workability: string;
  processNotes: string;
  generalNotes: string;
}
export const ALLOY_TRIALS_STORAGE_KEY = 'goldsmith-alloy-trials-v1';

export function validateAlloyTrial(input: Omit<AlloyTrial, 'id' | 'createdAt'>): void {
  if (!input.name.trim()) throw new RangeError('Trial name is required');
  if (!Number.isFinite(input.goldPurityPae) || input.goldPurityPae <= 0 || input.goldPurityPae > 16) throw new RangeError('Gold purity must be in (0, 16]');
  if (![input.copperGrams, input.silverGrams, input.theoreticalPurityPae].every(Number.isFinite) ||
      input.copperGrams < 0 || input.silverGrams < 0 || input.theoreticalPurityPae <= 0 || input.theoreticalPurityPae > 16) throw new RangeError('Invalid alloy composition');
  if (input.measuredPurityPae !== null && (!Number.isFinite(input.measuredPurityPae) || input.measuredPurityPae <= 0 || input.measuredPurityPae > 16)) throw new RangeError('Measured purity must be in (0, 16]');
  if (input.status === 'verified' && input.measuredPurityPae === null) throw new RangeError('A verified trial requires measured assay purity');
}
export function createAlloyTrial(input: Omit<AlloyTrial, 'id' | 'createdAt'>, now = new Date()): AlloyTrial {
  validateAlloyTrial(input);
  return { ...input, id: globalThis.crypto?.randomUUID?.() ?? `trial-${now.getTime()}-${Math.random().toString(36).slice(2)}`, createdAt: now.toISOString() };
}
export function parseAlloyTrials(raw: string | null): AlloyTrial[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((row): row is AlloyTrial => {
      if (!row || typeof row !== 'object') return false;
      const item = row as Partial<AlloyTrial>;
      return typeof item.id === 'string' && typeof item.name === 'string' &&
        typeof item.createdAt === 'string' && ['draft', 'tested', 'verified'].includes(String(item.status)) &&
        typeof item.goldWeight === 'object' && typeof item.goldPurityPae === 'number' &&
        typeof item.copperGrams === 'number' && typeof item.silverGrams === 'number' &&
        typeof item.theoreticalPurityPae === 'number' &&
        (item.measuredPurityPae === null || typeof item.measuredPurityPae === 'number');
    });
  } catch { return []; }
}
export function compareAssay(trial: Pick<AlloyTrial, 'theoreticalPurityPae' | 'measuredPurityPae'>): number | null {
  return trial.measuredPurityPae === null ? null : trial.measuredPurityPae - trial.theoreticalPurityPae;
}
