# Gold Recovery Estimate

The workshop panel estimates recoverable gold from old or low-purity feedstock.

## Inputs
- Feedstock mass, entered through the shared gram or Myanmar kyat/pae/yway/point control.
- Current feedstock purity in Myanmar pae (0–16).
- Estimated gold recovery rate, entered by the workshop operator from measured historical results or a representative trial.
- Expected recovered gold purity in pae.

No universal recovery rate is assumed. The recovery-rate field is intentionally blank until the operator enters a process-specific estimate.

## Calculation
Input fine-gold mass = feedstock mass × input purity / 16

Recovered fine-gold mass = input fine-gold mass × recovery rate / 100

Estimated fine-gold loss = input fine-gold mass − recovered fine-gold mass

Estimated gross recovered gold mass = recovered fine-gold mass / (recovered purity / 16)

The selected recovered purity must be high enough that the estimated gross recovered mass does not exceed the feedstock mass. Otherwise the inputs are physically inconsistent for a process that adds no material.

The panel separately shows non-recovered total mass. This includes base metals and residues; it must not be interpreted as gold loss. These are planning estimates only and must be checked against actual weighing and assay after recovery.
