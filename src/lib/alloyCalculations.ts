/**
 * Gold alloy and workshop process calculations.
 * Purity values are normalized fractions (0..1), independent of the
 * displayed convention (Myanmar 16-pae or international 24-karat).
 */
export interface AlloyBlendInput {
  existingMassGrams: number;
  existingPurity: number;
  additionPurity: number;
  targetPurity: number;
}
export interface AlloyBlendResult {
  additionMassGrams: number;
  finalMassGrams: number;
  existingFineGoldGrams: number;
  addedFineGoldGrams: number;
  finalFineGoldGrams: number;
}
export interface ProcessLossResult {
  inputMassGrams: number;
  lossPercent: number;
  expectedLossGrams: number;
  expectedFinishedMassGrams: number;
}
export interface RequiredInputResult {
  targetFinishedMassGrams: number;
  lossPercent: number;
  requiredInputMassGrams: number;
  expectedLossGrams: number;
}
function positive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be greater than zero`);
}
function purity(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(`${name} must be between 0 and 1`);
}
function lossRate(value: number): void {
  if (!Number.isFinite(value) || value < 0 || value >= 100) throw new RangeError('lossPercent must be from 0 to less than 100');
}
export function myanmarPaeToFineness(pae: number): number {
  if (!Number.isFinite(pae) || pae < 0 || pae > 16) throw new RangeError('pae must be between 0 and 16');
  return pae / 16;
}
export function karatToFineness(karat: number): number {
  if (!Number.isFinite(karat) || karat < 0 || karat > 24) throw new RangeError('karat must be between 0 and 24');
  return karat / 24;
}
export function finenessToMyanmarPae(fineness: number): number {
  purity('fineness', fineness);
  return fineness * 16;
}
export function finenessToKarat(fineness: number): number {
  purity('fineness', fineness);
  return fineness * 24;
}
/** Solve (M × P1 + x × P2) / (M + x) = target purity for x. */
export function calculateAlloyBlend(input: AlloyBlendInput): AlloyBlendResult {
  positive('existingMassGrams', input.existingMassGrams);
  purity('existingPurity', input.existingPurity);
  purity('additionPurity', input.additionPurity);
  purity('targetPurity', input.targetPurity);
  const { existingMassGrams: mass, existingPurity: current, additionPurity: addition, targetPurity: target } = input;
  if (Math.abs(target - current) < 1e-12) {
    return { additionMassGrams: 0, finalMassGrams: mass, existingFineGoldGrams: mass * current, addedFineGoldGrams: 0, finalFineGoldGrams: mass * current };
  }
  const denominator = addition - target;
  if (Math.abs(denominator) < 1e-12) throw new RangeError('Target equals addition purity and cannot be reached with finite addition');
  const additionMassGrams = mass * (target - current) / denominator;
  if (!Number.isFinite(additionMassGrams) || additionMassGrams <= 0) throw new RangeError('Target purity cannot be reached with the selected addition material');
  const finalMassGrams = mass + additionMassGrams;
  const existingFineGoldGrams = mass * current;
  const addedFineGoldGrams = additionMassGrams * addition;
  return { additionMassGrams, finalMassGrams, existingFineGoldGrams, addedFineGoldGrams, finalFineGoldGrams: existingFineGoldGrams + addedFineGoldGrams };
}
export function calculateProcessLoss(inputMassGrams: number, lossPercent: number): ProcessLossResult {
  positive('inputMassGrams', inputMassGrams);
  lossRate(lossPercent);
  const expectedLossGrams = inputMassGrams * lossPercent / 100;
  return { inputMassGrams, lossPercent, expectedLossGrams, expectedFinishedMassGrams: inputMassGrams - expectedLossGrams };
}
export function calculateRequiredInputMass(targetFinishedMassGrams: number, lossPercent: number): RequiredInputResult {
  positive('targetFinishedMassGrams', targetFinishedMassGrams);
  lossRate(lossPercent);
  const requiredInputMassGrams = targetFinishedMassGrams / (1 - lossPercent / 100);
  return { targetFinishedMassGrams, lossPercent, requiredInputMassGrams, expectedLossGrams: requiredInputMassGrams - targetFinishedMassGrams };
}
