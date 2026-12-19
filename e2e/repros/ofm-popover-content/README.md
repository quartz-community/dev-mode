---
title: "Repro: ofm-popover-content"
issue: null
plugins: [obsidian-flavored-markdown]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: ofm-popover-content

## Problem

OFM's browser scripts set up content on `nav` / `render`, which run before any popover preview
exists, so content inside a hover preview was never set up: Mermaid diagrams stayed raw source
text, folding arrows never appeared (`allow-fold-*` missing), collapsible callouts had no explicit
grid rows (no animation on the first toggle), and task checkboxes didn't show their saved state.
After an SPA navigation, the checkbox script also counted the checkboxes of previews still in the
page as the current page's (saving them under the wrong keys).

Quartz 5.6 (jackyzha0/quartz#2779) dispatches `popover` once when it adds a preview
(`detail.element` = the `body > .popover` element).

## Steps

1. `just site-serve repro:ofm-popover-content`
2. Open `/`, hover "Target page".

## Expected

Asserted by repro.spec.ts (inside `body > .popover .popover-inner`): the diagram renders (no
expand button: a preview hides as soon as the pointer leaves it), callouts get their rows and
toggle, folding is on, checkboxes show target's saved state read-only; after SPA navigation and
back the reused preview still has its diagram and the main page's checkbox indices ignore it.

## Actual (before the fix)

All 5 tests failed (diagram: 0 SVGs; callout `style.gridTemplateRows` ""; folding classes
missing; checkbox unchecked).

## Notes

Fix (obsidian-flavored-markdown, branch `dev-mode/popover-event`): `src/scripts/popover.ts`
`onPopover()` — each script also handles `popover`, scoped to `detail.element`. Preview content
registers no `window.addCleanup` (the preview element survives navigations and is shown again
without another event). Pele / Mermaid.js render preview diagrams and drop their expand
button + popup; fold and callout setup are idempotent; checkboxes in previews show the previewed
page's saved state (slug from the popover id + `data-basepath`) and ignore clicks. Mermaid.js
renderer checked manually with `diagramRenderer: mermaid` (same spec passes). Quartz < 5.6: no
event, unchanged behaviour.
