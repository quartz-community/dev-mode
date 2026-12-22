---
title: "Repro for quartz-community/graph#42"
issue: "quartz-community/graph#42"
plugins: [graph]
status: fixed   # open | reproduced | fixed | wontfix
---

# Repro for quartz-community/graph#42

## Problem
The local graph sizes its canvas from `.graph-container` when it draws, and draws again only on `nav`, `render` and `themechange`: resizing the window leaves the canvas at its first width ([quartz-community/graph#42](https://github.com/quartz-community/graph/issues/42)).

## Steps
1. `just repro-build graph-42-canvas-resize` (or `just site-serve repro:graph-42-canvas-resize`)
2. Open `/alpha` in a wide window, then narrow it to 925px; or hide `.graph-container` while the page loads and show it afterwards.

## Expected
The canvas follows its container: it fits the column after narrowing, and a graph drawn while hidden is drawn at its size once shown.

## Actual

Resized: the canvas keeps its first width (wider than its column after narrowing, so the page scrolls sideways; narrower when the column grows). The report's second case, a graph drawn while hidden staying 0px wide, no longer happens: since 1.0.x the graph draws only when it is about to be seen (kept as a control).

## Notes
Root cause: `renderGraph` (graph.inline.ts) read `.graph-container`'s size once, for PixiJS's `app.init`, the zoom extent and the radial force, and nothing redrew on a resize.

Fix: a `ResizeObserver` on the container updates `width` / `height` (read wherever the graph is drawn or hit-tested, centred on `width / 2`), resizes the renderer, the zoom extent and the radial radius, and renders a frame; it ignores a hidden (0px) container and is disconnected in `dispose`.
