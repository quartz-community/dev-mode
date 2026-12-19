---
title: "Explorer toggle toggles twice after a render event"
issue: "quartz-community/explorer#61"
plugins: [explorer, encrypted-pages]
status: fixed # by quartz-community/explorer#63, released in explorer 1.2.8; reproduced on explorer main 6ebbd24
---

# Explorer toggle toggles twice after a `render` event

## Problem

`explorer.inline.ts` sets itself up on both `nav` and `render`. The click listeners it adds are removed
only via `window.addCleanup` (run on SPA `prenav`), so a `render` on the same page (encrypted-pages
dispatches one after unlocking) adds a second listener to the `.explorer-toggle` buttons, which stay in
the DOM. One click then toggles `.collapsed` twice: the explorer doesn't fold, the mobile drawer doesn't
open, and `mobile-no-scroll` on `<html>` gets out of step.

## Steps

`just site-serve repro:explorer-61-render-double-toggle`, open `/`, run
`document.dispatchEvent(new CustomEvent("render"))` in the console, click the "Explorer" title.
Or open `/Secret` and unlock with `hunter2`.

## Expected (asserted by repro.spec.ts)

Desktop (two explorers: the full one, and a desktop-only one with `rootFolder: Notes`) and mobile
(390 px): after one or several (overlapping) `render` events, after unlocking an encrypted page, and
after render → SPA navigation → render, one click on a toggle flips `.collapsed` exactly once (counted
with a MutationObserver), `aria-expanded` follows, and on mobile `mobile-no-scroll` follows the drawer.
Folder chevron/row clicks still toggle once after a render. `control:` tests check the same without a
render.

## Actual (explorer main 6ebbd24)

7 of 10 fail: 2 flips per click after one render, 5 after four renders. Folder clicks are fine (the tree
is re-rendered, so its listeners land on new elements); the controls pass.

## Notes

Fix: quartz-community/explorer#63 — one `AbortController` per explorer (`src/components/scripts/listeners.ts`),
aborted before re-binding; one page-level `addCleanup` aborts all on `prenav`. All 10 pass with it.

Run: `just repro-check explorer-61-render-double-toggle`.
