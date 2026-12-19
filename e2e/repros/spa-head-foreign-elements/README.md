---
title: "SPA navigation removes head elements added by extensions"
issue: "jackyzha0/quartz#2770"
plugins: []
status: fixed # jackyzha0/quartz#2773 (merged on v5, after 5.5.0)
---

# Repro for jackyzha0/quartz#2770

## Problem

SPA navigation removed every `<head>` element not marked `data-persist`, including those a browser
extension added after the page loaded (Obsidian Web Clipper's embedded panel lost its styles).

## Steps

1. `just site-serve repro:spa-head-foreign-elements`, open `/`.
2. Add a `<style id="ext">` to the head, follow the link to "other".

## Expected

`style#ext` is still there; the head still holds one `<title>` and only the new page's metadata.

## Actual

`style#ext` is gone after the first navigation.

## Notes

Root cause: `quartz/components/scripts/spa.inline.ts` head swap used
`document.head.querySelectorAll(":not([data-persist])")`. Fix (jackyzha0/quartz, branch
`fix/spa-head-foreign-elements`): track the head elements Quartz rendered in a `WeakSet` (first page
at startup, then each swapped-in page) and replace only those.
