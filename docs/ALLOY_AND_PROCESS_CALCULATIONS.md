# Alloy Purity and Workshop Process Calculations

## Purity scales are kept separate

The calculator converts either displayed scale to a normalized fine-gold fraction:
- Myanmar 16-pae scale: fineness = pae / 16.
- International 24-karat scale: fineness = karat / 24.

For example, 15 pae is 15/16 = 0.9375 fine-gold fraction, while 18K is 18/24 = 0.75. The UI lets the operator select the scale explicitly; it does not treat the labels as interchangeable.

## Alloy blending

For existing mass M, existing purity P1, addition-material purity P2, target purity Pt, and required addition mass x:

(M x P1 + x x P2) / (M + x) = Pt

Rearranging:

x = M x (Pt - P1) / (P2 - Pt)

All purity values in the formula are normalized fractions from 0 to 1, regardless of display scale.

The target must be reachable by mixing the selected materials. The function rejects unreachable targets and non-positive addition masses. A target exactly equal to the addition material purity is an asymptote and cannot be reached by a finite amount, unless the existing material already matches the target.

This is a gold-content mass-balance calculation. It does not determine the separate copper, silver, zinc or other alloying-element recipe, nor predict density or colour. Assay the actual alloy.

## Process loss

For raw input mass M and workshop-entered loss rate r percent:

Expected finished mass = M x (1 - r / 100)

Expected loss mass = M x r / 100

To obtain a target finished mass T:

Required raw input = T / (1 - r / 100)

Expected loss = required raw input - T

The rate must be from 0% inclusive to 100% exclusive. No default industry loss rate is assumed. Enter a rate measured from the specific workshop process (melting, casting, filing, polishing, etc.). If several process stages have separate losses, calculate them sequentially or derive a measured combined rate; do not simply add percentages without checking the bases.

These are mass-balance estimates. They do not replace assay, weighing, or workshop process records.