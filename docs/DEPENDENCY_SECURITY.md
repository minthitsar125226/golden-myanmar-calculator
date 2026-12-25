# Dependency Security Status

Last verified: 2026-12-15
Branch: `feature/financial-market-dashboard`

## Production dependencies

- `npm audit --omit=dev`: 0 vulnerabilities (0 low, 0 moderate, 0 high, 0 critical).
- Removed unused direct dependencies `zod` and `@hookform/resolvers`.
- Moved `@capacitor/cli` to development dependencies; it is a build tool and is not required in the shipped app runtime.
- Upgraded `react-router-dom` to the patched 7.18.x line.
- Upgraded the development toolchain to Vite 7.3.x, Vitest 5.1.x, `@vitejs/plugin-react-swc` 4.3.x, and Tailwind Typography 0.5.20.
- The full audit now reports only four moderate findings in development/transitive packages; there are no high or critical findings. These remaining moderate findings are tracked rather than force-downgrading packages or accepting incompatible peer dependencies.

## Validation

The remediation workflow passed:
- ESLint
- Vitest regression suite
- Vite production build
- Production dependency audit

Development-only dependency findings are tracked separately by the full dependency audit workflow. Do not interpret the clean production audit as proof that the entire development toolchain has zero advisories.

## Branch safety

All changes are limited to `feature/financial-market-dashboard`. No changes were made to `main`.
