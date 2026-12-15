# Measurement Units Engine

The measurement engine supports the Myanmar goldsmith ruler convention and international length units without mixing ruler subdivisions with gold-weight units.

## Myanmar ruler convention

Confirmed workshop convention:

- 1 foot = 12 inches
- 1 inch = 16 pae
- 1 pae = 4 pyar (ပြား)
- 1 inch = 64 pyar
- 1 foot = 768 pyar

The workshop example **3 inches 4 pae 2 pyar** is:

- (3 × 64) + (4 × 4) + 2 = **210 pyar**
- 210 / 64 = **3.28125 inches**

In this module, pae and pyar refer only to ruler LENGTH subdivisions. They are not the gold-weight units used elsewhere in the app.

## Canonical precision

All lengths are stored internally as integer nanometres (bigint).

- 1 inch = exactly 25,400,000 nm
- 1 Myanmar ruler pyar = exactly 396,875 nm
- 1 mm = exactly 1,000,000 nm

This allows exact representation of both the Myanmar ruler tick and standard inch/metric conversions. Metric and imperial decimal input is converted to the nearest nanometre; output formatting rounds only to the requested display precision.

## API

src/lib/measurementUnits.ts exports:

- lengthToNanometres(value, unit) — international unit to canonical length.
- formatLength(nanometres, unit, fractionDigits) — format canonical length.
- convertLength(value, from, to, fractionDigits) — direct international conversion.
- myanmarRulerToNanometres({ feet, inches, pae, pyar }) — ruler fields to canonical length.
- nanometresToMyanmarRuler(nanometres) — nearest whole-ပြား ruler representation, including rounding information.
- formatMyanmarRuler(value) — display normalized ruler fields as ပေ၊ လက်မ၊ ပဲ၊ ပြား.

Supported international units: mm, cm, m, in, ft.

## Engineering boundaries

- This is a length engine; it does not change gold weight calculations.
- Traditional ruler subdivisions are integer counts. Overflow is normalized (for example, 16 pae becomes 1 inch).
- Metric-to-ruler conversion can land between ruler ticks. The conversion result therefore reports whether rounding occurred and the nanometre difference.
- Ring sizing standards and goldsmith process allowances should be separate modules/configurations, not silently embedded in unit conversion.
