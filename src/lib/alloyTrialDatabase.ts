import { toTotalPoints, type GramStandard, type GoldWeight } from './goldUtils';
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
const STATUSES: AlloyTrialStatus[] = ['draft', 'tested', 'verified'];
const CONDITIONS: AlloyWorkCondition[] = ['as-cast', 'annealed', 'cold-worked'];

export function validateAlloyTrial(input: Omit<AlloyTrial, 'id' | 'createdAt'>): void {
  if (!input || typeof input !== 'object') throw new TypeError('Trial data is required');
  if (typeof input.name !== 'string' || !input.name.trim()) throw new RangeError('Trial name is required');
  if (!STATUSES.includes(input.status)) throw new RangeError('Invalid trial status');
  if (!CONDITIONS.includes(input.workCondition)) throw new RangeError('Invalid work condition');
  if (input.gramStandard !== 'old' && input.gramStandard !== 'new') throw new RangeError('Invalid gram standard');
  let weightPoints: number;
  try { weightPoints = toTotalPoints(input.goldWeight); } catch { throw new RangeError('Invalid gold weight'); }
  if (!Number.isFinite(weightPoints) || weightPoints <= 0) throw new RangeError('Gold weight must be greater than zero');
  if (!Number.isFinite(input.goldPurityPae) || input.goldPurityPae <= 0 || input.goldPurityPae > 16) throw new RangeError('Gold purity must be in (0, 16]');
  if (![input.copperGrams, input.silverGrams, input.theoreticalPurityPae].every(Number.isFinite) ||
      input.copperGrams < 0 || input.silverGrams < 0 || input.theoreticalPurityPae <= 0 || input.theoreticalPurityPae > 16) throw new RangeError('Invalid alloy composition');
  if (input.measuredPurityPae !== null && (!Number.isFinite(input.measuredPurityPae) || input.measuredPurityPae <= 0 || input.measuredPurityPae > 16)) throw new RangeError('Measured purity must be in (0, 16]');
  if (input.status === 'verified' && input.measuredPurityPae === null) throw new RangeError('A verified trial requires measured assay purity');
  if (![input.observedColor, input.workability, input.processNotes, input.generalNotes].every(value => typeof value === 'string')) {
    throw new TypeError('Trial notes must be text');
  }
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
    const seenIds = new Set<string>();
    return parsed.filter((row): row is AlloyTrial => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
      const item = row as Partial<AlloyTrial>;
      if (typeof item.id !== 'string' || !item.id.trim() ||
          typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt))) return false;
      try {
        validateAlloyTrial(item as Omit<AlloyTrial, 'id' | 'createdAt'>);
        if (seenIds.has(item.id)) return false;
        seenIds.add(item.id);
        return true;
      } catch { return false; }
    });
  } catch { return []; }
}
export function compareAssay(trial: Pick<AlloyTrial, 'theoreticalPurityPae' | 'measuredPurityPae'>): number | null {
  return trial.measuredPurityPae === null ? null : trial.measuredPurityPae - trial.theoreticalPurityPae;
}
