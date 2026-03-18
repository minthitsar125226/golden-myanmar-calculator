export const UNITS = {
  KYAT_TO_PAE: 16,
  PAE_TO_YWAY: 8,
  YWAY_TO_POINT: 10,
  KYAT_TO_GRAM: 16.606,
};

export interface GoldWeight {
  kyat: number;
  pae: number;
  yway: number;
  point: number;
}

export function normalizeWeight(w: GoldWeight): GoldWeight {
  let totalPoints =
    w.kyat * UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT +
    w.pae * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT +
    w.yway * UNITS.YWAY_TO_POINT +
    w.point;

  const point = totalPoints % UNITS.YWAY_TO_POINT;
  totalPoints = Math.floor(totalPoints / UNITS.YWAY_TO_POINT);
  const yway = totalPoints % UNITS.PAE_TO_YWAY;
  totalPoints = Math.floor(totalPoints / UNITS.PAE_TO_YWAY);
  const pae = totalPoints % UNITS.KYAT_TO_PAE;
  const kyat = Math.floor(totalPoints / UNITS.KYAT_TO_PAE);

  return { kyat, pae, yway, point };
}

export function toTotalPoints(w: GoldWeight): number {
  return (
    w.kyat * UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT +
    w.pae * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT +
    w.yway * UNITS.YWAY_TO_POINT +
    w.point
  );
}

export function fromTotalPoints(totalPoints: number): GoldWeight {
  return normalizeWeight({ kyat: 0, pae: 0, yway: 0, point: totalPoints });
}

export function addWeights(weights: GoldWeight[]): GoldWeight {
  const total = weights.reduce((sum, w) => sum + toTotalPoints(w), 0);
  return fromTotalPoints(total);
}

export function subtractWeights(a: GoldWeight, b: GoldWeight): GoldWeight {
  const diff = toTotalPoints(a) - toTotalPoints(b);
  return fromTotalPoints(Math.max(0, diff));
}

export function toGrams(w: GoldWeight): number {
  const kyatEquivalent =
    w.kyat +
    w.pae / UNITS.KYAT_TO_PAE +
    w.yway / (UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY) +
    w.point / (UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT);
  return kyatEquivalent * UNITS.KYAT_TO_GRAM;
}

export function fromGrams(grams: number): GoldWeight {
  const kyatEquivalent = grams / UNITS.KYAT_TO_GRAM;
  const totalPoints = Math.round(
    kyatEquivalent * UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT
  );
  return fromTotalPoints(totalPoints);
}

export function calculatePrice(w: GoldWeight, pricePerKyat: number): number {
  const kyatEquivalent =
    w.kyat +
    w.pae / UNITS.KYAT_TO_PAE +
    w.yway / (UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY) +
    w.point / (UNITS.KYAT_TO_PAE * UNITS.PAE_TO_YWAY * UNITS.YWAY_TO_POINT);
  return kyatEquivalent * pricePerKyat;
}

export function formatWeight(w: GoldWeight): string {
  return `${w.kyat}K ${w.pae}P ${w.yway}Y ${w.point}Pt`;
}

export function formatMMK(amount: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(amount));
}

export const emptyWeight = (): GoldWeight => ({ kyat: 0, pae: 0, yway: 0, point: 0 });
