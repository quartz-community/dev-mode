---
title: "Repro: syntax-highlighting-popover-preview"
issue: null
plugins: [syntax-highlighting]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: syntax-highlighting-popover-preview

## Problem

A code block in a popover preview has no copy button. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:syntax-highlighting-popover-preview`
2. Hover a link to a note with a code block.

## Expected

The preview's code block has a copy button that copies the code.

## Actual (before the fix)

No copy button: `clipboard.inline.ts` sets up `pre` blocks on `nav`/`render` only, and nothing ran for preview content.

## Notes

Fixed by handling Quartz 5.6's `popover` event (scoped to `event.detail.element`). The code is now read when the button is clicked: `innerText` is empty while the preview is still `visibility: hidden`, which is when `popover` fires, so a button set up then copied an empty string. Quartz < 5.6 never fires `popover`. Branch `dev-mode/popover-event` in `repos/syntax-highlighting`.
