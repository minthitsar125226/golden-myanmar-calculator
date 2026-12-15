# Gold-Copper-Silver Alloy Composition

## Terminology

The Myanmar-localized interface uses only **ကြေးနီ** (copper) and **ငွေ** (silver).

## Inputs and mass basis

The operator enters:
- Existing gold weight in kyat and optional weight pae.
- Existing gold purity in Myanmar pae (0–16).
- Added copper mass in grams.
- Added silver mass in grams.
- One kyat gram convention: legacy 16.606 g or 16.329 g.

The gram convention is explicit because both conventions exist in the legacy application and neither is silently selected as a universal standard. The selected standard affects the conversion between Myanmar weight units and grams.

## Mass balance and resulting purity

Let:
- G = initial gold-alloy mass in grams
- P = initial gold purity in Myanmar pae
- C = added copper mass in grams
- S = added silver mass in grams

Fine gold mass = G × P / 16

Final mass = G + C + S

Final purity in pae = (fine gold mass / final mass) × 16

Final karat = (fine gold mass / final mass) × 24

Copper and silver are treated as containing no gold for this calculation. If the additions are not pure copper or pure silver, their actual assay/purity must be accounted for before use.

## Composition percentages

Copper percentage = C / final mass × 100

Silver percentage = S / final mass × 100

Gold-alloy feed percentage = G / final mass × 100

These are mass percentages of the charged materials. Gold-alloy feed includes its non-gold constituents; it is not the same as fine-gold percentage.

## Color and mechanical-property limitations

The UI reports only a relative tendency:
- More copper than silver can increase the warm/red influence.
- More silver than copper can increase the pale/yellow influence.

These are qualitative trends, not calibrated color predictions. Exact color depends on gold fineness, full alloy composition, casting/annealing history, surface finish, and lighting.

Copper can increase hardness in many gold-copper alloys, but the actual hardness and ductility depend on composition, heat treatment, cooling, cold work, and microstructure. The app therefore does not claim a numeric hardness, softness, melting point, or casting result from the three mass inputs alone.

Before using any calculated blend as a production recipe, make a small test batch and verify its fineness by assay and its color/mechanical behavior in the workshop. Do not infer a traditional workshop recipe from these mass-balance calculations.

## Scope

This engine is a ternary mass-balance helper for gold feed + copper + silver. It does not model phase diagrams, oxidation, zinc or other additions, solder, melt loss, segregation, or refining. Process loss is calculated separately using a measured workshop loss rate.
