---
title: "Graph: switching light/dark mode keeps zoom, pan and layout"
issue: "quartz-community/graph#45"
plugins: [graph]
status: fixed # open | reproduced | fixed | wontfix
---

# Graph: switching light/dark mode keeps zoom, pan and layout

## Problem

Switching the theme drew the local graph, and an open global graph, again from scratch: a new
canvas at the initial zoom and pan, and a new layout run (nodes land elsewhere).

## Expected (asserted by repro.spec.ts)

- Local graph (`a`): zoomed and panned, the layout settled; the `.darkmode` button switches the
  theme. The same `<canvas>` is still in the page, every node is where it was (< 1 px), and the
  labels have a new fill colour.
- Global graph: open, zoomed and panned, settled; a `themechange` (as the system appearance
  switching fires it) keeps the same canvas and node positions, and recolours its labels.

## Notes

Reproduced with graph 1.1.1 (both tests: a new canvas after the switch).

Root cause: the `themechange` listener in `graph.inline.ts` called `renderLocal()` and
`showGlobalGraph()`, which dispose the graph and build a new one.

Fix (repos/graph, branch `dev-mode/graph-45-46`): `renderGraph` reads the colours in
`readColors()`, draws a node in `drawNode()`, and returns its cleanup with a `recolor()` that
reads the colours again, redraws the node circles, sets the labels' fill and renders a frame.
The listener calls `recolor()` on the graphs drawn; the simulation and zoom are untouched. A
graph not drawn yet reads the colours when it is. `e2e/tests/bug-repro.spec.ts` (#2372)
expected the redraw and now expects the labels recoloured in place.
