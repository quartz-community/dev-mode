---
title: "Repro: short-permalinks-popover-preview"
issue: null
plugins: [short-permalinks]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: short-permalinks-popover-preview

## Problem

The short link button in a popover preview does nothing. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:short-permalinks-popover-preview`
2. Hover a link to a note that has a short link (the button sits in `beforeBody`, part of the preview).

## Expected

Clicking the preview's button copies the short link.

## Actual (before the fix)

The button had no click handler: it is set up on `nav` only.

## Notes

Fixed by also setting up buttons on Quartz 5.6's `popover` event, scoped to the preview element. Branch `dev-mode/popover-event` in `repos/short-permalinks`.
