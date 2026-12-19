---
title: "Repro: excalidraw-popover-preview"
issue: null
plugins: [obsidian-plugin-excalidraw]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: excalidraw-popover-preview

## Problem

- Hovering a link to a drawing page showed **no preview at all**: the Excalidraw frame had no
  `.popover-hint`, so Quartz's popover found nothing to show.
- A preview of a note that embeds a drawing showed the drawing inert and without its embedded
  notes/web pages (overlays are `display: none` until the script positions them):
  `excalidraw.inline.ts` sets drawings up on `nav`, before any preview exists.

## Steps

1. `just site-serve repro:excalidraw-popover-preview`, open `/`
2. Hover "Drawing", "Embeds", "Static Embed"

## Expected

- A preview of the drawing page shows the drawing; previews of drawings (page or embed) place the
  embedded-note overlay on the drawing.
- `enableInteraction` (default true) and `|static` / `|interactive` decide pan/zoom
  (`data-interactive`); `|static` ignores the wheel.
- Hovering again does not set the drawing up twice (one wheel = one 0.15 zoom step).

## Actual (before)

Drawing page: no `body > .popover` at all. Embeds: `.excalidraw-page` without `data-interactive`,
overlay hidden, wheel did nothing.

## Notes

Fix (obsidian-plugin-excalidraw, branch `dev-mode/popover-event`): handle Quartz 5.6's `popover`
event (quartz#2779) by setting up the `.excalidraw-page`s inside `event.detail.element` only;
`initPanZoom` marks the container `data-initialized` (cleared by `window.addCleanup`) so nothing is
set up twice; `ExcalidrawFrame` marks its stage `popover-hint` (on the frame, not the body, which
notes embed — a nested hint would be moved out of the embed). Older Quartz never fires the event.
