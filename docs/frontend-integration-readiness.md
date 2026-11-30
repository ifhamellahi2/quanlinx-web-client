# Frontend Integration Readiness — v1.0.0-rc.1

Status: **frontend-ready for review; not backend-ready**. This release checkpoint contains the complete Phase 01–11 web client with typed provider contracts and a mock implementation. It does not connect to Odoo, a database, hosting, SaaS infrastructure or any external service.

## What is ready

- **Typed seams.** `src/providers/contracts.ts` defines authentication, sessions, users, companies, applications, navigation, workspace, dashboard, search, models, fields, records, views, actions, settings, permissions, notifications and contact contracts. `src/engine/contracts.ts` defines the metadata and data-provider contracts. A real provider can replace `src/providers/mock/` and `src/engine/mock-provider.ts` without changing page components.
- **One composition root.** `src/app/AppProviders.tsx` and `src/app/App.tsx` are the only places where mock providers and lazy routes are assembled.
- **Consistent provider use.** Engine-facing pages consume `useEngineProvider()`; specialized pages consume `SpecializedContext`; company switching synchronizes the session contract and invalidates cached queries.
- **Validated metadata.** Zod schemas for applications, settings, views, fields, widgets and administration metadata reject or safely fall back from unsupported definitions.
- **Tested workflows.** 190 unit tests plus 12 repeatable browser workflows A–L and a 9-viewport responsive smoke check pass against the production preview.
- **Measured build.** Main JS fell 13.7% raw / 12.1% gzip; throttled cold load improved in steady-state runs. See `docs/performance-report.md`.

## What an Odoo integration must still do

1. Implement the provider contracts against Odoo RPC/JSON-RPC with explicit authentication, session refresh and company scoping.
2. Map Odoo models, fields, views and access rights onto the validated metadata schemas; treat this frontend's role data as illustrative only.
3. Replace browser-local mutation with server-side validation, transactions and workflow execution. Odoo remains authoritative for calculations, permissions, constraints and state transitions.
4. Replace simulated POS payments, barcode devices, file storage, messaging, imports, document generation and audit events with real services, each with its own consent and error handling.
5. Add a real deployment, observability, backup and security review. Nothing here provisions or hosts a service.

## Release boundary

This checkpoint is local only: no push, no publish, no deployment, no Odoo work. The tag `v1.0.0-rc.1` marks the reviewed frontend state, not production readiness. Explicit limitations are in `docs/known-limitations.md`.
