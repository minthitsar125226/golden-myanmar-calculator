/**
 * Length measurement engine for Myanmar goldsmith rulers and international units.
 *
 * Myanmar ruler convention supplied and confirmed by the workshop user:
 *   1 foot = 12 inches
 *   1 inch = 16 pae
 *   1 pae = 4 pyar (ပြား)
 *   1 inch = 64 pyar
 *
 * IMPORTANT: These pae/pyar values are LENGTH subdivisions, not gold-weight units.
 * Canonical storage is integer nanometres. One Myanmar ruler pyar is exactly
 * 1/64 inch = 396,875 nm because 1 inch = exactly 25,400,000 nm.
 */

export type InternationalLengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

export interface MyanmarRulerLength {
  feet: number;
  inches: number;
  pae: number;
  pyar: number;
}

export interface MyanmarRulerConversion {
  /** Nearest whole Myanmar ruler pyar. */
  ruler: MyanmarRulerLength;
  /** Total whole pyar represented by ruler. */
  totalPyar: bigint;
  /** Exact nanometres represented by the rounded ruler value. */
  representedNanometres: bigint;
  /** Original minus represented length; zero means exact. */
  differenceNanometres: bigint;
  /** True when the input was not an exact whole-pyar ruler length. */
  rounded: boolean;
}

const NANOMETRES_PER_UNIT: Record<InternationalLengthUnit, bigint> = {
  mm: 1_000_000n,
  cm: 10_000_000n,
  m: 1_000_000_000n,
  in: 25_400_000n,
  ft: 304_800_000n,
};

export const MYANMAR_RULER = {
  INCHES_PER_FOOT: 12n,
  PAE_PER_INCH: 16n,
  PYAR_PER_PAE: 4n,
  PYAR_PER_INCH: 64n,
  PYAR_PER_FOOT: 768n,
  NANOMETRES_PER_PYAR: 396_875n,
  NANOMETRES_PER_INCH: 25_400_000n,
} as const;

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`);
  }
}

function roundDivHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError('denominator must be positive');
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

/** Parse a plain decimal string exactly; exponent notation and excess precision are rejected. */
function decimalToNanometres(value: string | number, nanometresPerUnit: bigint): bigint {
  const input = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(input);
  if (!match) throw new RangeError('length must be a non-negative plain decimal number');

  const whole = BigInt(match[1]);
  const fraction = match[2] ?? '';
  if (fraction.length > 12) throw new RangeError('length supports at most 12 decimal places');

  const denominator = 10n ** BigInt(fraction.length);
  const numerator = whole * denominator + (fraction ? BigInt(fraction) : 0n);
  return roundDivHalfUp(numerator * nanometresPerUnit, denominator);
}

/** Convert an international length value to canonical integer nanometres. */
export function lengthToNanometres(
  value: string | number,
  unit: InternationalLengthUnit,
): bigint {
  const factor = NANOMETRES_PER_UNIT[unit];
  if (!factor) throw new RangeError(`unsupported length unit: ${unit}`);
  return decimalToNanometres(value, factor);
}

/** Format canonical nanometres in an international unit without floating-point arithmetic. */
export function formatLength(
  nanometres: bigint,
  unit: InternationalLengthUnit,
  fractionDigits = 6,
): string {
  if (nanometres < 0n) throw new RangeError('nanometres must not be negative');
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 12) {
    throw new RangeError('fractionDigits must be an integer from 0 to 12');
  }

  const factor = NANOMETRES_PER_UNIT[unit];
  if (!factor) throw new RangeError(`unsupported length unit: ${unit}`);
  const scale = 10n ** BigInt(fractionDigits);
  const scaled = roundDivHalfUp(nanometres * scale, factor);
  const whole = scaled / scale;
  if (fractionDigits === 0) return whole.toString();
  const fraction = (scaled % scale).toString().padStart(fractionDigits, '0');
  return `${whole}.${fraction}`;
}

/** Convert an international unit to another, returning a formatted decimal string. */
export function convertLength(
  value: string | number,
  from: InternationalLengthUnit,
  to: InternationalLengthUnit,
  fractionDigits = 6,
): string {
  return formatLength(lengthToNanometres(value, from), to, fractionDigits);
}

/** Convert Myanmar ruler fields to canonical nanometres. Overflow is normalized naturally. */
export function myanmarRulerToNanometres(value: MyanmarRulerLength): bigint {
  if (!value || typeof value !== 'object') throw new TypeError('ruler length is required');
  assertNonNegativeInteger('feet', value.feet);
  assertNonNegativeInteger('inches', value.inches);
  assertNonNegativeInteger('pae', value.pae);
  assertNonNegativeInteger('pyar', value.pyar);

  const totalPyar =
    BigInt(value.feet) * MYANMAR_RULER.PYAR_PER_FOOT +
    BigInt(value.inches) * MYANMAR_RULER.PYAR_PER_INCH +
    BigInt(value.pae) * MYANMAR_RULER.PYAR_PER_PAE +
    BigInt(value.pyar);
  return totalPyar * MYANMAR_RULER.NANOMETRES_PER_PYAR;
}

/** Convert canonical nanometres to the nearest whole Myanmar ruler pyar. */
export function nanometresToMyanmarRuler(nanometres: bigint): MyanmarRulerConversion {
  if (nanometres < 0n) throw new RangeError('nanometres must not be negative');
  const totalPyar = roundDivHalfUp(nanometres, MYANMAR_RULER.NANOMETRES_PER_PYAR);
  let remaining = totalPyar;

  const feet = remaining / MYANMAR_RULER.PYAR_PER_FOOT;
  remaining %= MYANMAR_RULER.PYAR_PER_FOOT;
  const inches = remaining / MYANMAR_RULER.PYAR_PER_INCH;
  remaining %= MYANMAR_RULER.PYAR_PER_INCH;
  const pae = remaining / MYANMAR_RULER.PYAR_PER_PAE;
  const pyar = remaining % MYANMAR_RULER.PYAR_PER_PAE;
  const representedNanometres = totalPyar * MYANMAR_RULER.NANOMETRES_PER_PYAR;

  return {
    ruler: {
      feet: Number(feet),
      inches: Number(inches),
      pae: Number(pae),
      pyar: Number(pyar),
    },
    totalPyar,
    representedNanometres,
    differenceNanometres: nanometres - representedNanometres,
    rounded: nanometres !== representedNanometres,
  };
}

/** Format ruler values using the workshop terms: ပေ၊ လက်မ၊ ပဲ၊ ပြား. */
export function formatMyanmarRuler(value: MyanmarRulerLength): string {
  const nanometres = myanmarRulerToNanometres(value);
  const normalized = nanometresToMyanmarRuler(nanometres).ruler;
  return `${normalized.feet} ပေ ${normalized.inches} လက်မ ${normalized.pae} ပဲ ${normalized.pyar} ပြား`;
}
