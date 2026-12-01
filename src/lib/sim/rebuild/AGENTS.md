# Unified operations rebuild

- `generatePlatformDataset` owns all new interconnected fictional business records; never import legacy Nova financial fixtures into this namespace, so new businesses cannot inherit old transactions.
- `model.ts` contains pure registration, setup and API request rules; `store.ts` hydrates the versioned browser-only namespace after mount, so SSR remains deterministic and production data stays untouched.
- New entry experience uses `Shell` and leaf routes under `/workspace`, `/register`, and `/operations`; legacy routes remain recoverable but are not the navigation foundation, so the product is operations-first rather than a retrofit.
- Training identity, assignment permissions, feature decisions and sandbox scope grants are explicitly simulations; Live never issues credentials, moves money or grants production authority.
- Product-specific operation templates configure initial readiness only; detailed order, stock and reservation workflows wait for separate product specifications.
