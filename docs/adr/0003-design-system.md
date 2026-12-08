# ADR 0003: Interface design system

Status: accepted (2026-12-09).

## Context

The v1.0.0 interface was a single stylesheet with hex colours, a purple accent,
one border radius everywhere and page layouts built from repeated "empty
panel" boxes. The design specification (`docs/design-spec.pdf`) fixes what
NEXUS does: plan review before execution, exact-scope approvals, receipts,
journals, verified artifacts. It leaves the visual language open. The product
is an operations console for one person on their own computer: people read
state, check identifiers and decide whether an action may run. The redesign
keeps every feature and requirement and changes only the visual design and
the flow between screens.

## Decision

### Character

NEXUS looks like an instrument panel for a careful operator: dark slate
surfaces, one cool signal colour, monospaced figures, and amber reserved for
the moments when the agent is holding for a human decision. The approval
panel is the one deliberately loud element. Everything else stays quiet so the
hold point reads first.

### Colour

- All colours are OKLCH custom properties in `src/styles/tokens.css`.
  Components never declare raw colours.
- Neutral surfaces step by lightness on hue 255: canvas 0.165, then surfaces
  at 0.205, 0.245 and 0.29 in dark mode. A raised surface is lighter, not
  shadowed. Light mode inverts the steps and adds a 1px shadow to white cards.
- One accent, "Beacon" (`oklch(0.8 0.125 205)` dark, `oklch(0.49 0.11 215)`
  light), marks primary actions, focus, selection and live activity. It
  replaces the v1 purple. Gradients are rare, interpolate `in oklch`, and only
  tint selected cards and the approval panel.
- Six status colours share one lightness per theme (0.80 dark, 0.50 light):
  queued (violet), running (blue), awaiting approval (amber), completed
  (green), failed (red), cancelled (grey). Hue and an icon carry the meaning,
  so no state shouts louder than another and colour is never the only cue.
- Decorative borders use alpha (`oklch(... / 0.12)`) so they sit correctly on
  any surface. Form-control borders use a stronger alpha that reaches 3:1.
- Contrast: every text pair is at least 4.5:1 and every control boundary at
  least 3:1 in both themes. The pairs were checked numerically (62 pairs) and
  axe runs on every screen in both themes in the E2E suite.

### Type

- IBM Plex Sans Variable for reading text and JetBrains Mono Variable for
  identifiers, hashes, paths, model tags, counts and timings. Both are bundled
  from `@fontsource-variable` (OFL-1.1). There are no CDN requests.
- Scale from a 15px body: display 30, title 22, heading 17, body 15, small 13,
  caption 12. Weights 420, 520 and 600. Figures use tabular numerals.
- Long SHA-256 values are shown as `first6…last6` with a copy button. The full
  value is in the title and is copied exactly.

### Space, shape and motion

- 4px spacing scale (`--space-1` to `--space-16`).
- Concentric radii: panels 14px, cards 10px, controls 8px; elements nested in
  a padded group use the outer radius minus the padding.
- Icons are Lucide (ISC). Stroke width follows the adjacent text weight: 1.75
  next to regular text, 2.1 next to semibold labels.
- A faint dot grid textures the canvas only, never a surface.
- Motion is short (120–260ms) and only answers an action: disclosure chevrons,
  dialog entry, the copy icon swapping with a brief blur. Every duration drops
  to zero under `prefers-reduced-motion`.
- Layout height uses `100dvh`. Every interactive target is at least 44px.

### Components and flow

Shared components live in `src/components` (AppShell parts, PageHeader, Card,
Badge, StatusChip, Tabs, Disclosure and Accordion, DataTable, Stepper,
Dialog and ConfirmDialog, Toast, Skeleton, EmptyState, CopyableHash). Task
creation became a five-step wizard; plan review uses step cards with a sticky
start bar; the cockpit leads with state, progress and the approval panel and
puts the record behind Timeline, Receipts, Journal and Artifacts tabs.
Destructive actions confirm in a native `<dialog>` with the safe choice
focused first.

### Model emblems

Model cards show an original geometric emblem generated from the family name
(FNV-1a hash: polygon, rotation, motif, hue, monogram). Vendor logos are never
used or imitated, and hues avoid the amber band reserved for approvals.

## Consequences

- One token file controls both themes. A new state or surface needs a token,
  not a hex value in a component.
- The approval panel's amber and hatched stripe are reserved. Other screens
  must not borrow them, or the hold point stops standing out.
- Fonts add about 90 KB of WOFF2 for Latin, loaded from the local bundle.
- Component tests run in a real browser through Playwright against a
  development-only harness page, because the approved dependency list has no
  DOM emulator. They run with the E2E suite rather than with Vitest.
- Avoided on purpose: purple-to-blue gradients, glassmorphism, emoji icons,
  oversized heroes, centred layouts, decorative charts. The Overview activity
  chart appears only when there is real data and has a table alternative.
