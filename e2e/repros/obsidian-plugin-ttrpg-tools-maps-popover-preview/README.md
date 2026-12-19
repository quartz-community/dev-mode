---
title: "Repro: obsidian-plugin-ttrpg-tools-maps-popover-preview"
issue: null
plugins: [obsidian-plugin-ttrpg-tools-maps]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: obsidian-plugin-ttrpg-tools-maps-popover-preview

## Problem

A ```zoommap map in a popover preview is an empty box. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:obsidian-plugin-ttrpg-tools-maps-popover-preview`
2. Hover a link to a note with a map.

## Expected

The preview builds the map (image, markers), once, and navigating away removes it without errors.

## Actual (before the fix)

The root stayed uninitialised (an empty bordered box): maps are built on `nav`/`render` only.

## Notes

Fixed by building the maps of a preview on Quartz 5.6's `popover` event (scoped to the preview). `instance.destroy()` runs on the next navigation, which also removes the preview. Branch `dev-mode/popover-event` in `repos/obsidian-plugin-ttrpg-tools-maps`.
