---
title: "Repro: note-properties-popover-preview"
issue: null
plugins: [note-properties]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: note-properties-popover-preview

## Problem

A popover preview ignores the reader's collapsed properties view. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:note-properties-popover-preview`
2. Collapse the properties view on a page, then hover a link to another note.

## Expected

The preview's properties view is collapsed too, with `is-collapsed`; toggling it keeps the class in step (and `maxValueHeight` applies).

## Actual (before the fix)

The preview showed the build's default (open), without `is-collapsed`: `init()` only looks at the page's first `details.note-properties` on `nav`/`render`.

## Notes

Fixed by running `init` on Quartz 5.6's `popover` event, scoped to the preview. Branch `dev-mode/popover-event` in `repos/note-properties`.
