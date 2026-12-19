---
title: "Repro: bases-page-popover-preview"
issue: null
plugins: [bases-page]
status: fixed # open | reproduced | fixed | wontfix
---

# Repro: bases-page-popover-preview

## Problem

View tabs and sortable columns of a ```base block do nothing in a popover preview. Quartz 5.6 (jackyzha0/quartz#2779) fires `popover` with `detail.element` when it adds a preview.

## Steps

1. `just site-serve repro:bases-page-popover-preview`
2. Hover a link to a note with a two-view ```base block.

## Expected

Tabs switch views, headers sort, and each tab's `aria-controls` names its own panel in the preview.

## Actual (before the fix)

Clicks did nothing (`bases.inline.ts` sets up on `nav`/`render`); `aria-controls`/`aria-labelledby` pointed at the un-prefixed ids (Quartz prefixes ids in previews with `popover-internal-`, not references).

## Notes

Fixed by handling Quartz 5.6's `popover` event (scoped to the preview), re-linking tabs and panels to their actual ids, and treating an id used by another element in the document (e.g. a base in another preview) as taken. A `.base` file's own page is not previewed at all (its `.bases-page` is outside any `.popover-hint`), unchanged here. Branch `dev-mode/popover-event` in `repos/bases-page`.
