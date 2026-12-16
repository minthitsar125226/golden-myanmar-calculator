# Gold Recovery Estimate

The workshop panel estimates recoverable gold from old or low-purity feedstock.

## Inputs and automatic rate selection
- Feedstock mass, entered through the shared gram or Myanmar kyat/pae/yway/point control.
- Current feedstock purity in Myanmar pae.
- Expected recovered gold purity in pae for the estimate.
- Optional operator-entered recovery percentage. When provided, this overrides the historical workshop rate.
- If the percentage is left blank, the app uses the fine-gold-weighted average of saved measured recovery trials on this device.
- If no measured trials exist, the app does not invent a default percentage and explains that a history-based estimate is not available yet.

## Recording workshop trials
After a real recovery operation, record the actual recovered gross mass and its measured assay purity. The app derives the observed rate as:

Observed recovery rate = (recovered gross mass × measured recovered purity / 16) ÷ (input mass × input purity / 16) × 100

The historical rate is weighted by input fine-gold mass across all saved trials, rather than taking a simple average of percentages. Trials are stored in this device/browser localStorage and can be deleted individually. They are not synced between devices.

## Estimate calculation
Input fine-gold mass = feedstock mass × input purity / 16

Recovered fine-gold mass = input fine-gold mass × selected recovery rate / 100

Estimated fine-gold loss = input fine-gold mass − recovered fine-gold mass

Estimated gross recovered gold mass = recovered fine-gold mass / (expected recovered purity / 16)

The selected recovered purity must be high enough that the estimated gross recovered mass does not exceed the feedstock mass. Otherwise the inputs are physically inconsistent for a process that adds no material.

The panel separately shows non-recovered total mass. This includes base metals and residues; it must not be interpreted as gold loss. These are planning estimates only and must be checked against actual weighing and assay after recovery.
