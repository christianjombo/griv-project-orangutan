# Owner operation experience

- First-owner readiness is derived by `src/lib/operations/readiness.ts` from shared Serve/Retail configuration, never onboarding notes or checklist flags, so deleting or invalidating configuration immediately changes readiness.
- Merchant operational pages project active browser-account memberships into the existing product actor model through `src/lib/operations/identity.ts`; task links preserve the role workflows without an impersonation selector, while isolated simulator routes retain developer fixtures.
- Operation navigation uses the optional `section` search parameter on the existing operation route for Overview, Setup, Operations, Team and Reports; setup writes the same product repositories used by daily workflows, avoiding parallel catalogs.
- Invitations carry per-operation workflow roles and pending/draft lifecycle state; only a separate matching verified account can accept, so role definitions never inflate the active workforce.
