# Griv unified operations rebuild — first delivery

## Delivered
The root page now opens the new operations-first Training workspace rather than the legacy finance signup. The preserved Griv logo, semantic color palette and Hanken Grotesk typography remain; the existing JetBrains Mono font token is now loaded as well.

Connected browser-persistent journeys:
- Training identity → business category → legal-form/jurisdiction-sensitive registration → business/location/operation creation → operation-specific setup → workspace. Draft recovery was verified after reload.
- Add operations without repeating registration; create optional organizations and locations, nested zones and distinct stations.
- Fictional Eni Stores, Club Uranium, Ibom Grand Hotel, independent restaurant and shortlet businesses share the new dataset. Existing Nova Retail transactions are never imported.
- Simulated invitations → acceptance → scoped assignments; employee navigation and direct operation access checks; suspension removes assigned access.
- Bulk Payouts activation request → illustrative requirements → simulated review → separate Manager and Owner assignments. No payout execution.
- API applications → per-scope justification → simulated Serve sandbox review; Pharmacy remains restricted with separate review. Revocation and separate Live eligibility requests are represented. HTTPS webhook configuration is stored without delivery or fabricated secrets.
- Compliance presents separate business, operation and capability contexts; business review submissions never create official approvals.

## Safety and recovery
Recovery archive: `.lovable/recovery/griv-before-rebuild.tar.gz`, captured from the pre-rebuild Git revision d4a118c. It includes source, brand assets, dependency manifests and configuration, excludes repository metadata and credentials, and does not modify Git history. Legacy financial and commerce routes remain in source and accessible directly, but are absent from the new navigation. Existing persistent application tables were inspected read-only; no schema, integration settings, users or records were deleted or modified.

New demo persistence is exclusively the versioned `griv:operations-foundation:v1` browser-storage namespace. Legacy simulation overlays are not touched. The new workspace has no financial history, balances, stock movements, production keys or provider destinations.

## Validation
- Before changes: 21 test files / 231 tests passed.
- After changes: 22 test files / 255 tests passed, including 24 concrete new domain/safety tests.
- Current application compilation: successful.
- Browser verified registration and reload recovery; restaurant setup and saved configuration read-back; adding an operation; Eni structure; invitation acceptance; Club Uranium feature request and distinct manager/owner access; Serve vs Pharmacy scope outcomes; separate Live eligibility; hotel-specific setup; employee restricted direct access.
- Desktop 1440×1000 and mobile 390×844 reviewed; no mobile horizontal overflow. No browser page errors in the connected checks.
- All existing 231 regression tests still pass. Existing financial store/generator files remain unchanged; this is not a new claim of production financial readiness.

## Architectural decisions
Typed foundational contracts and pure rules live in `src/lib/sim/rebuild/model.ts`; one deterministic dataset provides connected new demonstration records; one browser-only store hydrates after mount. New contextual navigation uses TanStack leaf routes and a dedicated Shell. Technical rules are recorded in root AGENTS.md and `src/lib/sim/rebuild/AGENTS.md`.

## Incomplete / deviations from the full milestone
This delivery prioritizes the explicitly allowed functioning vertical slice and extends it with interactive workforce, feature, compliance and API requests. It is **not the complete first milestone**.
- Account creation is a clearly labelled training profile, not secure authentication. Actual sign-in, verification emails, recovery, invitation delivery and multi-user backend persistence are not connected to the rebuild.
- Assignments are coarse owner/manager/employee/developer previews, not complete job-function, action-permission, shift or resource policies. Managers/developers use synthetic broad demo contexts; there is no server-enforced authorization.
- Setup tasks accept textual configuration. They are not complete typed catalog, room-inventory, availability or rate editors; task readiness does not certify operational/compliance readiness.
- The existing Phase 02 legal-entity model is retained, but the new editable training hierarchy does not yet provide full editable legal ownership, account usage or multi-product enablement management.
- Compliance requirements are illustrative, not authoritative jurisdiction policy. Evidence uploads, expiry/renewal, reviewer decisions and audit are incomplete.
- Feature discovery/settings are a foundation, not a billing, entitlement or execution service. Features do not execute real shared workflows.
- Sandbox and Live are integration eligibility presentations, not independent working runtime environments; all actual new operational mutations remain in one isolated Training dataset. No Live execution is enabled.
- Working API credentials, credential rotation, deliveries, webhook retries and usage logs require secure backend services and are unavailable.
- Serve, Retail and Stay expose distinct setup and operating context. All nine products have registration/setup templates; complete product-specific workspaces, shared Catalog/Inventory/Payments/Procurement/Finance/Approvals/Reporting screens and detailed operational flows are incomplete.
- Product-specific operational specifications have not been invented or begun. Nothing automatically proceeds into subsequent phases.

## Changed files
- `AGENTS.md`, `roadmap.md`.
- `.lovable/recovery/griv-before-rebuild.tar.gz`, this report.
- `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/routes/cards.index.tsx`, `src/routes/cards.$cardId.tsx` (the two legacy card routes only gained missing metadata).
- New `src/routes/register.tsx`, `src/routes/operations.$operationId.tsx`, `src/routes/workspace.tsx`, `src/routes/workspace.index.tsx`, `src/routes/workspace.structure.tsx`, `src/routes/workspace.workforce.tsx`, `src/routes/workspace.features.tsx`, `src/routes/workspace.compliance.tsx`, `src/routes/workspace.developer.tsx`.
- Automatically regenerated `src/routeTree.gen.ts` (not manually edited).
- New `src/components/griv/rebuild/`: Shell, Overview, Register, Operation, Structure, Workforce, Features, Compliance, Developer.
- New `src/lib/sim/rebuild/`: model, dataset, store, head, AGENTS.md.
- New `src/test/rebuild-foundation.test.ts`.
