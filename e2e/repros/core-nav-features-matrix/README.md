---
title: "Repro for jackyzha0/quartz#2779"
issue: "jackyzha0/quartz#2779"
plugins: []
status: reproduced # open | reproduced | fixed | wontfix
---

# Repro for jackyzha0/quartz#2779

## Problem

SPA navigation, popovers and prefetching are separate settings whose scripts depend on each other, and an offline build turns all three off. jackyzha0/quartz#2779 adds a `popover` event and teaches the capability check about `enablePopovers`; this checks, for every combination (and `--offline`), that the events, globals, previews and navigation in a browser match what the capability check reports.

## Steps

1. `just repro-build core-nav-features-matrix` (or `just site-serve repro:core-nav-features-matrix`)
2. Open `/` …

## Expected

Per combination: `nav` always; `prenav` only with SPA; `popover` (once per preview, with its element) only with popovers; `window.quartzPrefetch` only with prefetching; viewport prefetching without a hover; with SPA and prefetching, the target page fetched once for prefetch, preview and navigation together; no console or page errors.

## Actual

## Notes

On v5 without jackyzha0/quartz#2779, the 6 combinations with popovers on fail (no `popover` event); the other 7 pass. With #2779 (and its offline capability fix) all 13 pass: `DEV_MODE_QUARTZ_DIR=<worktree of the PR> just repro-check core-nav-features-matrix`. Set `status: fixed` once #2779 is on v5.

The spec builds each variant itself (`prepareSite` with a config overlay, `extraArgs: ["--offline"]` for the offline one) instead of one repro folder per combination.
