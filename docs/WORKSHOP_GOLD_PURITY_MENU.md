# Workshop Gold Purity Menu

The workshop screen owns production-facing gold purity and alloy-process tools.

## Menu structure

- **ရွှေရည်**: Myanmar 16-pae and international 24-karat purity scales; calculate the required addition mass to reach a target purity; calculate process loss and required starting mass.
- **သတ္တုစပ်မှတ်တမ်း**: Gold-copper-silver mass-balance calculation with saved trial records, measured assay, search, comparison, and CSV export.
- **ကုန်ကြမ်း**: Workshop material inventory ledger.
- **အလုပ်အမိန့်**: Production job orders and material movements.
- **Backup**: Local workshop data export and restore.

## Consolidation

The generic purity-blending and process-loss panel is rendered only inside the workshop's **ရွှေရည်** menu. It is no longer embedded in the jewellery engineering panel.

The copper/silver composition calculation is kept with the alloy-trial record workflow, where the calculated composition can be saved together with its assay and workshop observations. The duplicate live copper/silver calculator was removed from the generic purity panel.

## Calculation conventions

- Myanmar purity: 0–16 pae, converted to fineness by dividing by 16.
- International purity: 0–24 karat, converted to fineness by dividing by 24.
- Blending uses mass balance: `x = M × (Ptarget − Pcurrent) / (Paddition − Ptarget)`.
- Process loss is user-entered and must be based on measured workshop history; no fixed loss percentage is assumed.
- Weight inputs support grams and Myanmar kyat/pae/yway/point using the explicitly selected 16.606 g or 16.329 g per kyat standard.

These are theoretical mass-balance calculations. They do not replace assay testing or workshop verification.
