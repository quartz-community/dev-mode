---
title: "Repro: canvas-popover-preview"
issue: null
plugins: [canvas-page]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: canvas-popover-preview

## Problem

A popover preview of a canvas page, or of a note that embeds a canvas, showed the canvas unfitted
(1:1 from the top left, most nodes outside the box) and inert. `canvas.inline.ts` sets canvases up
on `nav`/`render`, before any preview exists; nothing ran for the preview's copy. A `|static` embed
in a preview was also moved out of its embed (see Notes).

## Steps

1. `just site-serve repro:canvas-popover-preview`, open `/`
2. Hover "Board", "Embeds", "Static Embed"

## Expected

- The previewed canvas (page or embed) is fitted: both nodes inside the preview's box.
- `enableInteraction` (default true) and the `|static` / `|interactive` embed flags decide whether it
  pans and zooms (`data-interactive`); a `|static` embed stays fitted but ignores the wheel.
- Hovering the same link again does not set the canvas up twice (one wheel = one pan step).

## Actual (before)

`.canvas-container` in the preview had no `data-initialized` / `data-interactive`, no transform
(screenshot: only "Node A" visible, the edge running off the box), wheel did nothing.

## Notes

- Fix (canvas-page, branch `dev-mode/popover-event`): `initCanvas(root)` also runs on Quartz 5.6's
  `popover` event (`document.dispatchEvent(new CustomEvent("popover", { detail: { element } }))`,
  quartz#2779), scoped to `event.detail.element`; `data-initialized` keeps a canvas from being set
  up twice, per-canvas cleanup goes through `window.addCleanup` as before. Older Quartz never fires
  the event.
- Second bug, found by the `|static` case: `CanvasBody` rendered `article.canvas-page.popover-hint`.
  Quartz renders the page body into `htmlAst`, so a note embedding the canvas contained a nested
  `.popover-hint`, and `popover.inline.ts` appends every `.popover-hint` it finds, moving the nested
  canvas out of its `.transclude` to the end of the preview (losing `data-embed-alias`, so `|static`
  was ignored). The hint moved to the frame (`div.canvas-stage.popover-hint`), like Quartz's own
  frames. (Quartz core could also skip nested hints; not changed here.)
