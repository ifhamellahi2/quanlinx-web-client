---
name: QuanLinx Spectrum
description: A calm, premium interface system for powerful business operations.
colors:
  canvas: "#F5F3EF"
  paper: "#FFFEFA"
  sidebar: "#F0EEEA"
  border: "#E7E4DE"
  ink: "#292923"
  muted: "#6C6B64"
  action: "#30352F"
  iris: "#8D73C2"
  sky: "#7098C5"
  sage: "#6E9B80"
  amber: "#C99556"
  rose: "#C88C95"
  iris-ink: "#6C5398"
  sky-ink: "#46698E"
  sage-ink: "#3D6F4D"
  amber-ink: "#81591E"
  rose-ink: "#944640"
  iris-soft: "#EEE7F7"
  sky-soft: "#E6EDF6"
  sage-soft: "#E5EEE5"
  amber-soft: "#F6EBD9"
  rose-soft: "#F5E6E8"
  success: "#3E7653"
  warning: "#926422"
  danger: "#A74740"
  info: "#4C7097"
typography:
  display:
    fontFamily: "Space Grotesk Variable, Space Grotesk, sans-serif"
    fontSize: "clamp(26px, 2.2vw, 30px)"
    fontWeight: 520
    lineHeight: 1.15
    letterSpacing: "-.045em"
  headline:
    fontFamily: "Space Grotesk Variable, Space Grotesk, sans-serif"
    fontSize: "18px"
    fontWeight: 540
    letterSpacing: "-.025em"
  title:
    fontFamily: "Space Grotesk Variable, Space Grotesk, sans-serif"
    fontSize: "15–16px"
    fontWeight: 550
    letterSpacing: "-.02em"
  body:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "12px"
    fontWeight: 600
rounded:
  control: "6px"
  surface: "9px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "34px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "34px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "34px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#FFFDFC"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "34px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "5px"
    padding: "0 10px"
    height: "36px"
  surface:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "24px"
---

# Design System: QuanLinx Spectrum

## Overview

**Creative North Star: "Powerful underneath, peaceful on the surface"**

QuanLinx Spectrum makes dense business work feel composed rather than imposing. Warm paper neutrals carry most of the interface; dark, steady action controls and a small set of soft functional accents make hierarchy clear without turning every module into a colorful dashboard. The system is quietly functional, with clear states and restrained detail.

The layout favors familiar workspace navigation, compact data surfaces, and focused actions. Components stay direct and legible, with borders and tonal separation doing most of the structural work. Metadata-aware fields use the same labels, required markers, read-only surfaces, and validation feedback as standard controls.

**Key Characteristics:**
- Warm, paper-like neutrals with restrained botanical and mineral accents.
- Clear, compact hierarchy suited to operational workflows.
- Refined controls, low ornament, and visible keyboard focus.
- Responsive navigation and data surfaces that preserve task context.

## Colors

The palette pairs warm studio neutrals with quiet, functional accents; the primary action remains dark and stable.

### Primary
- **Charcoal Action** (`colors.action`): Use for primary actions, selected navigation, and strong control emphasis.

### Secondary
- **Soft Iris** (`colors.iris`): Use sparingly for category identity and selection.
- **Muted Sky** (`colors.sky`): Use for informational and cool category cues.
- **Quiet Sage** (`colors.sage`): Use for progress and successful completion.
- **Soft Amber** (`colors.amber`): Use for warning and demo-state cues.
- **Dusty Rose** (`colors.rose`): Use for subdued alert markers and rose-toned categories.
- **Accent surfaces** (`colors.*-soft`): Pair each accent with its soft surface for badges and small semantic groupings; avoid large saturated fills.
- **Accent inks** (`colors.*-ink`): Use the darker ink variant for text on soft accent surfaces so labels stay legible without relying on the pale fill.

### Tertiary
- **Success Green** (`colors.success`): Confirmation and positive status text.
- **Warning Ochre** (`colors.warning`): Cautionary status.
- **Danger Brick** (`colors.danger`): Destructive actions, errors, and validation.
- **Information Blue** (`colors.info`): Informational links and status.

### Neutral
- **Canvas** (`colors.canvas`): The application background.
- **Paper** (`colors.paper`): Cards, fields, menus, and dialogs.
- **Sidebar** (`colors.sidebar`): Persistent navigation surface.
- **Border** (`colors.border`): Dividers, outlines, and quiet containment.
- **Primary ink** (`colors.ink`): Headings and primary content.
- **Muted stone** (`colors.muted`): Supporting text, labels, and secondary controls.

### Named Rules
**The Quiet Accent Rule.** Keep accents functional and localized; use the neutral palette for the majority of every screen.

## Typography

**Display Font:** Space Grotesk Variable (with Space Grotesk and sans-serif fallback)<br>
**Body Font:** Inter Variable (with Inter and sans-serif fallback)<br>
**Label/Mono Font:** Inter; use tabular numerals for financial and numerical values.

**Character:** Space Grotesk gives headings a compact, slightly distinctive voice; Inter keeps dense controls and records neutral and highly readable. Use weight and spacing to establish hierarchy rather than oversized type.

### Hierarchy
- **Display** (520, 26–30px, 1.15 line-height): Page titles; 26px is the compact end on small screens.
- **Headline** (540, 18px): Section headings within work surfaces.
- **Title** (550, 15–16px): Card headings, form sections and focused dialog headings.
- **Body** (400, 13–14px, 1.55 line-height): Explanatory copy and primary interface descriptions.
- **Label** (600, 12px): Field names, table headings and compact metadata; maintain contrast when muted.
- **Support** (11–12px): Dense secondary rows and chart ticks; keep numerical values tabular.

### Named Rules
**The Quiet Hierarchy Rule.** Reserve Space Grotesk for headings; keep labels and operational content in Inter, with size and weight doing the hierarchy work. Prefer sentence-case metadata; avoid all-caps labels that need letter-spacing to read.

## Layout

The desktop shell uses a fixed 248px navigation rail beside a flexible workspace, with a 64px utility bar and a centered content region capped at 1512px. Main content uses generous outer padding and compact internal rows; common spacing steps are 4, 8, 12, 16, 24, 32, 40, and 48px.

At 1100px, outer padding tightens and the navigation rail narrows. At 820px, the sidebar becomes a horizontal mobile navigation and the workspace becomes a single column. At 600px, utility controls condense, forms and input grids stack, and wide data tables scroll horizontally rather than compressing their columns. Respect the 320px minimum mobile viewport.

## Elevation & Depth

Surfaces are flat at rest. Borders and subtle changes in surface tone establish hierarchy; restrained shadows are reserved for menus, popovers, dialogs, notifications, and transient overlays. Focus is a visible 2 px `sky-ink` outline with 2 px offset on every focusable control, not elevation or a low-contrast shadow.

### Shadow Vocabulary
- **Overlay:** `0 8px 24px rgba(40, 39, 33, .10)` for menus and popovers.
- **Focused dialog:** `0 16px 45px rgba(40, 39, 33, .14)` for modal focus.
- **Toast:** `0 8px 20px rgba(40, 39, 33, .08)` for temporary notifications.

### Named Rules
**The Flat-at-Rest Rule.** Do not add ambient shadows to standard cards or fields; use tonal surfaces and borders, reserving shadows for floating layers.

## Shapes

Controls use gently rounded corners (6px); paper surfaces use a slightly more open radius (9px). Inputs and menus are tighter at 5–7px. Borders are thin and low-contrast, with no decorative icon containers. Circular silhouettes are reserved for avatars and small status marks.

## Components

### Buttons
- **Shape:** Compact, gently rounded controls (6px) with a 34px minimum height and 12px horizontal padding.
- **Primary:** Charcoal action fill and paper text; use for the main action in a local workflow.
- **Secondary:** Paper fill with a quiet border; use for adjacent or reversible actions.
- **Ghost:** Transparent at rest; a subtle neutral surface appears on hover.
- **Destructive:** Danger fill; reserve for an explicitly destructive action.
- **Hover / Focus:** Shift color and border gently; keyboard focus uses the shared visible focus ring.
- **Loading / Disabled:** Loading disables the control and displays a spinner; disabled controls use muted colors and a not-allowed cursor.

### Chips
- **Style:** Compact status badges (4px radius) with a pale semantic surface and legible `*--ink` text.
- **State:** Use the semantic tone for meaning; never use accent color alone when text can name the status.

### Cards / Containers
- **Corner Style:** Paper surfaces use the 9px surface radius, a thin border, and no resting shadow.
- **Background:** Paper on the warm canvas; use internal spacing from the shared scale.
- **Shadow Strategy:** None at rest; overlay elevation belongs to floating components.
- **Border:** Use the shared neutral border to distinguish a surface without a heavy frame.

### Inputs / Fields
- **Style:** Paper fill, a quiet 1px outline, 5px radius, and 35px minimum height.
- **Focus:** Shift the border toward sky and show the shared focus ring.
- **Error / Disabled:** Danger treatment identifies invalid data; disabled and read-only fields use a muted neutral surface and text.
- **Labels:** Keep labels visibly associated with controls; show required and validation feedback in text.

### Navigation
- **Style:** Sidebar is a subdued neutral surface; navigation items stay standalone with monochrome outline icons.
- **States:** Active links use paper fill and stronger text; hover uses a faint paper tint.
- **Mobile:** Replace the fixed rail with a horizontally scrollable navigation strip.

### Signature Component
**Metadata-driven fields** inherit their visible and editable behavior from field metadata. Keep custom-field presentation aligned with the same labels, required markers, read-only surfaces, and validation feedback as standard fields.

## Do's and Don'ts

### Do:
- **Do** use the shared semantic tokens for surfaces, text, borders, and actions.
- **Do** reserve Space Grotesk for headings and Inter for interface content.
- **Do** use tabular numerals wherever amounts or numerical records need column alignment.
- **Do** keep focus states visible and honor reduced-motion preferences.
- **Do** keep synthetic examples clearly identified as demonstration data.

### Don't:
- **Don't** use gradients, decorative icon backgrounds, or ornamental shadows.
- **Don't** spread functional accents across large areas or use color as the only status cue.
- **Don't** compress wide data tables to fit a narrow viewport; preserve their readable columns and allow horizontal scrolling.
- **Don't** imply that mock data, permissions, calculations, or workflows are authoritative production behavior.

## Revision

Phase 11 (v1.0.0-rc.1) aligned these tokens with the implementation: darker muted and accent-ink text, variable font families, visible focus outlines and no resting shadows. Phase 12 (v1.0.0-rc.2) raised the working type scale, replaced excessive uppercase metadata, added sticky-header scroll offsets and clarified functional accent use. See `docs/phase-12-visual-refinement.md` and `docs/accessibility-report.md`; formal WCAG 2.2 AA conformance is not claimed.
