/**
 * Planning estimate for recovering gold from old/low-purity workshop feedstock.
 * Recovery rate is an operator-entered estimate, not a universal process constant.
 * Output purity is explicit; recovered gross mass is not assumed to be 16 pae.
 */
export interface GoldRecoveryEstimateInput {
  inputMassGrams: number;
  inputPurityPae: number;
  recoveryRatePercent: number;
  recoveredPurityPae: number;
}
export interface GoldRecoveryEstimateResult {
  inputMassGrams: number;
  inputFineGoldGrams: number;
  recoveredFineGoldGrams: number;
  estimatedFineGoldLossGrams: number;
  recoveredGoldMassGrams: number;
  nonRecoveredTotalMassGrams: number;
  recoveryRatePercent: number;
  recoveredPurityPae: number;
}
function finiteRange(name: string, value: number, min: number, max: number, minExclusive = false): void {
  if (!Number.isFinite(value) || (minExclusive ? value <= min : value < min) || value > max) {
    throw new RangeError(`${name} must be ${minExclusive ? ">" : ">="} ${min} and <= ${max}`);
  }
}
export function calculateGoldRecoveryEstimate(input: GoldRecoveryEstimateInput): GoldRecoveryEstimateResult {
  finiteRange("inputMassGrams", input.inputMassGrams, 0, Number.MAX_VALUE, true);
  finiteRange("inputPurityPae", input.inputPurityPae, 0, 16, true);
  finiteRange("recoveryRatePercent", input.recoveryRatePercent, 0, 100);
  finiteRange("recoveredPurityPae", input.recoveredPurityPae, 0, 16, true);
  if (input.recoveredPurityPae < input.inputPurityPae * input.recoveryRatePercent / 100) {\n    throw new RangeError("recovered purity would require more total mass than the input feedstock");\n  }\n  const inputFineGoldGrams = input.inputMassGrams * input.inputPurityPae / 16;
  const recoveredFineGoldGrams = inputFineGoldGrams * input.recoveryRatePercent / 100;
  const estimatedFineGoldLossGrams = inputFineGoldGrams - recoveredFineGoldGrams;
  const recoveredGoldMassGrams = recoveredFineGoldGrams / (input.recoveredPurityPae / 16);
  return {
    inputMassGrams: input.inputMassGrams,
    inputFineGoldGrams,
    recoveredFineGoldGrams,
    estimatedFineGoldLossGrams,
    recoveredGoldMassGrams,
    nonRecoveredTotalMassGrams: Math.max(0, input.inputMassGrams - recoveredGoldMassGrams),
    recoveryRatePercent: input.recoveryRatePercent,
    recoveredPurityPae: input.recoveredPurityPae,
  };
}
