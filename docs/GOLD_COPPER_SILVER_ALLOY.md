# Gold-Copper-Silver Alloy Composition

## Myanmar terminology

The localized interface uses only **ကြေးနီ** (copper) and **ငွေ** (silver).

## Inputs and mass basis

The operator enters existing gold weight in kyat and weight pae, existing gold purity in Myanmar pae (0–16), added copper and silver in grams, and an explicit kyat-to-gram convention.

- Legacy convention: 1 kyat = 16.606 g
- Alternate convention: 1 kyat = 16.329 g

The operator must select the workshop convention; the app does not claim one is universal.

## Mass balance

Let G be the initial gold-alloy feed mass, P its purity in Myanmar pae, C the copper addition and S the silver addition, all masses in grams.

- Fine gold = G × P / 16
- Final mass = G + C + S
- Final purity (pae) = fine gold / final mass × 16
- Final karat = fine gold / final mass × 24

Copper and silver are assumed to contain no gold. If the feedstocks are not pure, use assay results and account for their actual composition before relying on the calculation.

## Composition percentages

Copper % = C / final mass × 100. Silver % = S / final mass × 100. Gold-alloy feed % = G / final mass × 100. Gold-alloy feed percentage includes any non-gold constituents already present in the starting gold.

## Copper:silver ratio presets

The UI offers illustrative 1:3, 1:1 and 3:1 copper-to-silver presets. A preset preserves the current combined copper-plus-silver mass and changes only the split. These are comparison controls, not traditional recipes or validated color standards. If the total addition is zero, selecting a preset leaves both additions at zero.

Relative copper/silver amount is used only to describe which addition has greater influence. The app does not output a calibrated color swatch or exact color prediction. Gold fineness, full alloy chemistry, casting and heat-treatment history, surface finish and lighting all affect observed color.

## Workability and hardness

The UI lets the operator select the material's current process condition:
- As-cast: hardness depends on alloy composition and solidification/cooling history.
- Annealed: annealing can reduce work-hardening and improve ductility in suitable alloys.
- Cold-worked: deformation such as hammering or drawing can increase hardness and reduce ductility.

These are general metallurgical tendencies, not a hardness calculation. No numeric hardness, softness, melting point or guaranteed forming behavior is predicted. Actual behavior depends on composition, temperature, time, cooling, prior deformation and microstructure. Verify with a workshop test and, where needed, hardness/assay measurements.

## Scope and safety of use

This module is a ternary mass-balance calculator for gold-alloy feed + copper + silver. It does not model phase diagrams, oxidation, zinc or other additions, solder, melt loss, segregation, porosity or refining. Process loss is calculated separately using the operator's measured workshop loss rate.

Make a small trial batch before production. Confirm final fineness by assay and assess color and workability on the actual material. Do not treat the ratio presets as production recipes.
