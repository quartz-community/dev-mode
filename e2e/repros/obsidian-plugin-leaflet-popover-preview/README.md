---
title: "Repro: obsidian-plugin-leaflet-popover-preview"
issue: null
plugins: [obsidian-plugin-leaflet]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: obsidian-plugin-leaflet-popover-preview

## Problem

A ```leaflet map in a popover preview is an empty box. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:obsidian-plugin-leaflet-popover-preview`
2. Hover a link to a note with a map.

## Expected

The preview draws the map (controls, marker), once, and navigating away removes it without errors.

## Actual (before the fix)

An empty 300px box: maps inside `.popover` were skipped deliberately (README: "Maps in hover previews are not drawn"), as nothing announced previews.

## Notes

Fixed by mounting the maps of a preview on Quartz 5.6's `popover` event (scoped to the preview; `nav` still skips previews). The map's cleanup runs on the next navigation, which also removes the preview. Branch `dev-mode/popover-event` in `repos/obsidian-plugin-leaflet`.
