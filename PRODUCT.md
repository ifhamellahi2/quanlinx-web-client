# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pakistani SMEs, established companies, and enterprises. Daily users include business owners, managers, accountants, sales teams, HR professionals, warehouse staff, procurement teams, manufacturing personnel, and system administrators with varying levels of technical knowledge.

## Product Purpose

QuanLinx is a customizable ERP frontend for managing business operations including sales, purchases, inventory, accounting, CRM, employees, manufacturing, and reporting. Success means users can efficiently manage daily work through an intuitive interface that adapts to their installed applications, features, permissions, company configuration, and industry needs.

## Positioning

A React frontend that can be configured for different business implementations and will later connect to customer-managed Odoo 20 Community installations. Phase 01 is frontend-only and uses realistic mock data.

## Operating Context

Users work daily across business operations in professionally configured company and enterprise implementations. A simplified, guided experience for small shops is a later goal and is outside this phase.

## Capabilities and Constraints

- Phase 01 established the interactive React foundation, responsive shell, component showcase, Contacts demonstration, sample form, typed provider contracts, and mock data.
- Phase 02 adds the complete frontend-only mock authentication experience: sign-in, recovery/reset, invitations, activation, two-factor and recovery-code verification, database selection, session restoration and expiry, protected routes, access denied, and sign-out.
- Phase 03 adds a customer-facing business dashboard, reusable responsive application shell, metadata-driven company navigation, three demonstration business configurations, global command search, and categorized mock notifications.
- Phase 04 adds a metadata-driven Universal View Engine with typed schemas, registered field/renderer/action registries, safe unsupported-metadata fallback, and shared List, Form, Kanban, Calendar, Graph, Pivot, and Activity views across ten demonstration models. All data, calculations, permissions, and workflow transitions remain synthetic and in-memory. See `docs/phase-04.md` and `screenshots/phase-04-review-20261130/`.
- Phase 05 adds a metadata-driven field/widget library with registered standard, relational, transactional, business, file/media, and record-communication widgets, structured conditions, formatting, validation, and safe fallbacks. All values, calculations, permissions, and activity state remain synthetic and in-memory. See `docs/phase-05.md` and `screenshots/phase-05-review-20261130/`.
- Phase 06 extends the Application Center into a reusable metadata-driven catalog with 26 illustrative applications, dependency and lifecycle contracts, simulated install/update/uninstall flows, reusable configuration routes, and dynamic navigation/search/dashboard integration. Installation, feature enablement, permissions, and settings remain separate mock concerns; no real module is installed and no full Settings Center is added. See `docs/phase-06.md` and `screenshots/phase-06-review-20261130/`.
- Phase 07 adds a metadata-driven Settings Center and Universal Settings Engine: validated setting schemas, structured conditions and dependencies, installation/company/user/application-scoped mock persistence, dirty draft handling with discard and reset, save-failure simulation, role-restricted sections, safe unsupported-metadata fallbacks, and dynamic integration with navigation, search, dashboard and application configuration routes. All settings remain frontend-only mock values; no backend, email, security enforcement, or module installation is performed. See `docs/phase-07.md` and `screenshots/phase-07-review-20261130/`.
- Phase 08 adds a metadata-driven Administration Center for browser-local users, invitations, companies, organization structure, roles/groups, permission grants and record-rule concepts, supported by simulated security sessions, audit events, last-admin/self-deactivation/company/cycle safeguards, role-aware navigation and search, and effective-permission-driven workspace behavior. No real identity, authorization, database provisioning, email delivery or backend enforcement is implemented. See `docs/phase-08.md` and `screenshots/phase-08-review-20261130/`.
- Phase 09 adds a validated, extensible registry of eleven independently lazy-loaded specialized interfaces for point of sale, barcode operations, manufacturing, bank reconciliation, documents, communication, planning, CSV import/export, print-friendly previews, and limited frontend customization preview. Availability respects installed applications, enabled features, company context and Administration permissions. All flows are simulated with company-isolated browser-local state; camera, payment terminals, gateways, fiscal devices, messaging delivery, and backend imports are not operational. See `docs/phase-09.md` and `screenshots/phase-09-review-20261130/`.
- Phase 10 refines the same frontend for phones and tablets: centralized responsive conventions for 320–1536+ px, adaptive bottom navigation driven by installed/enabled applications, mobile auth and dashboard layouts, metadata-driven mobile list cards, contained scrolling for wide analytical views, responsive Administration and Settings Centers, and adaptive specialized workspaces. Calculations, validation, workflow restrictions, permissions, unsaved-change guards, provider architecture and lazy routes are unchanged. The nine-viewport smoke matrix and representative captures are documented in `docs/phase-10.md` and `screenshots/phase-10-review-20261130/`; visual inspection and formal WCAG conformance were not performed.
- Phase 11 finalizes the frontend as local release candidate `v1.0.0-rc.1`: severity-classified audit, session and company-sync fixes, shared engine-provider use, formula-safe CSV, accessibility token/focus/skip-link fixes, lazy-loaded engine and administration code, 190 tests, 12 browser workflow checks A–L, a hardened nine-viewport smoke check and representative captures. No Critical finding remained and all High findings were fixed. WCAG 2.2 AA is a target, not a certification; visual inspection and formal audit were unavailable. See `docs/phase-11.md`, `docs/frontend-audit.md`, `docs/performance-report.md`, `docs/accessibility-report.md`, `docs/frontend-integration-readiness.md` and `docs/known-limitations.md`.
- Phase 12 refines the same frontend as local release candidate `v1.0.0-rc.2`: readable Spectrum type scale, contextual navigation, functional application accent colors, clearer settings and status presentation, and stable sticky-header offsets. Provider contracts, workflows and all 190 tests are preserved; 12 workflow checks A–L and the nine-viewport smoke check pass. Computed metrics and matching before/after captures are evidence only — human visual approval and formal WCAG 2.2 AA conformance remain outstanding. See `docs/phase-12-visual-refinement.md`.
- Odoo 20 Community integration follows after frontend development; no live integration is implemented or tested in the current phases.
- Odoo remains authoritative for business calculations, permissions, validation, and workflow execution.
- Do not build SaaS infrastructure, database provisioning, subscriptions, or a separate ERP business engine.
- Preserve the existing QuanLinx brand and Spectrum V1.0 identity. The approved visual reference PDF and pilot repository are not available in the current project folder.
- Universal Odoo compatibility has not been established.

## Brand Commitments

- Brand: QuanLinx.
- Brand philosophy: “Powerful underneath. Peaceful on the surface.”
- Design system: QuanLinx Spectrum V1.0.
- Typography: Space Grotesk headings and Inter interface text.
- Iconography: Hugeicons Stroke Rounded; standalone monochromatic outline icons for primary actions and navigation.
- Use warm neutral surfaces, soft functional accents, restrained shadows, no gradients, and no decorative icon containers.

## Evidence on Hand

The user supplied the Spectrum V1.0 tokens and requirements in the project brief. No logo, wordmark, guidelines PDF, or pilot source files were found in the project folder. Any demonstration business data must be synthetic and clearly labeled.

## Product Principles

- Keep complex ERP capability calm and learnable.
- Adapt the interface to business configuration and permissions.
- Keep visual components independent of backend providers.
- Treat mock content as demonstration data, not customer data.
- Leave business authority with the future Odoo provider.

## Accessibility & Inclusion

Use semantic HTML, keyboard-accessible interactions, visible focus states, and responsive layouts for users with varying levels of technical knowledge.
