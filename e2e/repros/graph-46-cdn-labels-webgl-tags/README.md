---
title: "Graph: self-hosted libraries, initial label opacity, renderer failure, tag pages"
issue: "quartz-community/graph#46"
plugins: [graph]
status: fixed # open | reproduced | fixed | wontfix
---

# Graph: the four problems of quartz-community/graph#46

The reporter's options: local graph `depth: 1, showTags: false, opacityScale: 3`; global graph
`depth: -1, showTags: false`; tag-page on (default), which puts its virtual pages
`tags/<tag>` and `tags/index` into `contentIndex.json`.

## Expected (asserted by repro.spec.ts)

1. With `window.d3` / `window.PIXI` already defined (a site's own copies, injected here by an
   init script from the CDN files), the graph draws and nothing is requested from
   `cdn.jsdelivr.net/npm/(d3|pixi.js)@…` (those requests are aborted).
2. With `opacityScale: 3`, labels show on the first render, before any zoom.
3. When PixiJS can start no renderer (every `getContext` returns null, no `navigator.gpu`),
   the container shows "Graph could not be drawn…", not an empty box.
   Control: with WebGL/WebGPU unavailable but a 2D context, PixiJS 8.23 falls back to its
   canvas renderer and the graph draws (also with Chromium's `--disable-webgl`, checked by
   hand).
4. The global graph (and the local one) with `showTags: false` has no `tags/*` nodes: exactly
   `/`, `a`, `b`.

## Notes

All four reproduced with graph 1.1.1 (the control passed).

1. `loadScript` only looked for a `<script src>` with the CDN URL. Now it first checks the
   global the script defines (`d3`, `PIXI`). Scripts are still inserted by the same exact URLs
   (Quartz's `--offline` builds rewrite those). The CDN load still waits for the
   IntersectionObserver: that is deliberate lazy loading (repro `graph-runtime`), not changed.
2. `zoomLabelOpacity` started at 0 and was computed only in the zoom handler. It now starts at
   the initial transform's value (`k = 1`); with the default `opacityScale: 1` that is still 0.
   The initial zoom is not scaled by `scale` (that option sizes labels); unchanged.
3. `await app.init()` rejected and `renderGraph`'s caller only logged it. Now `renderGraph`
   catches it, destroys the application and calls `showLoadError(graph, message)`. The
   reported "blank with `--disable-webgl`" does not reproduce with PixiJS 8.23 (canvas
   fallback); no Canvas 2D renderer of our own was added.
4. `buildGraphData` added every content index key at depth -1. It now leaves out `tags/*`
   pages without `showTags`, and the `removeTags` ones with it (unit tests in
   repos/graph `test/graphData.test.ts`).
