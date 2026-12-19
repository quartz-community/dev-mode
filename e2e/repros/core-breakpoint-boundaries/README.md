---
title: "Layouts mix at exactly 800px and 1200px wide"
issue: jackyzha0/quartz#2766
plugins: []
status: fixed # jackyzha0/quartz#2767 (merged on v5, after 5.5.0)
---

# Layouts mix at exactly 800px and 1200px wide

## Problem

Quartz's three layout media queries (`$mobile`, `$tablet`, `$desktop` in
`quartz/styles/variables.scss`) share their boundary widths: `$tablet` is
`(min-width: 800px) and (max-width: 1200px)` and `$desktop` is `(min-width: 1200px)`. At
exactly 1200px both `$tablet` and `$desktop` match, so the page takes the tablet grid while the
right sidebar keeps its desktop styles (a sticky column with the desktop padding). At 800px
`$mobile` and `$tablet` both match.

## Steps

1. `just site-serve repro:core-breakpoint-boundaries`
2. Open `/` at exactly 1200px (and 800px) wide.

## Expected

One layout per width: mobile up to 800px (as the plugins' own `max-width: 800px` rules have it),
tablet from 801px to 1200px, desktop from 1201px (asserted by repro.spec.ts).

## Actual (before the fix)

At 1200px: tablet grid (two columns), right sidebar a sticky column. At 800px: mobile grid,
with tablet rules applied as well.
