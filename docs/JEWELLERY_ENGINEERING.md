# Jewellery Engineering Calculations

The Jewellery Engineering panel is available below the ring/bangle measurement tools. It shows the input values, formula and substituted calculation steps so workshop users can follow how each result is produced.

## 1. Ring strip blank length

The panel estimates the strip length along the neutral axis (the approximate centre line through the strip thickness):

`L = π × (Dᵢ + t) + J + P`

- `Dᵢ`: measured inner diameter (mm)
- `t`: strip thickness (mm)
- `J`: explicitly entered joint allowance (mm)
- `P`: explicitly entered process allowance (mm)

Example: inner diameter 17.3 mm and thickness 1 mm gives `π × (17.3 + 1) ≈ 57.491 mm` before allowances.

This is a geometric approximation. Neutral-axis position can vary with material, bend radius and forming method. Validate against workshop practice before cutting valuable metal.

## 2. Rectangular sheet or strip mass

`V (cm³) = L (mm) × W (mm) × T (mm) ÷ 1000`

`Mass (g) = V (cm³) × density (g/cm³)`

The ÷1000 converts cubic millimetres to cubic centimetres.

Assumption: a uniform rectangular solid without holes, curvature or formed features.

## 3. Solid round wire mass

`Cross-section area (mm²) = π × d² ÷ 4`

`V (cm³) = Cross-section area × wire length (mm) ÷ 1000`

`Mass (g) = V × density`

Assumption: the wire has a uniform, fully solid circular cross-section along its length.

## 4. Hollow tube mass

`Metal cross-section area (mm²) = π × (D² − d²) ÷ 4`

`V (cm³) = Metal cross-section area × tube length (mm) ÷ 1000`

`Mass (g) = V × density`

- `D`: outside diameter (mm)
- `d`: inside diameter (mm), which must be smaller than D

The inner void is subtracted from the outer cylinder. Assumption: constant wall thickness and a uniform circular tube. End caps, solder, internal supports and closed ends are not included.

## Density and workshop validation

Density is intentionally a workshop-entered value. Do not assume one density for all gold purities or alloy recipes; copper, silver, zinc and other alloying proportions change density. Use a measured or otherwise verified density for the actual alloy.

These are theoretical geometry/material estimates. They do not automatically include melting/casting loss, porosity, solder, work-hardening, polishing loss, spring-back, forming deformation, or shop-specific fit adjustments. Validate dimensions, density and allowances against the actual alloy and workshop process before production.
